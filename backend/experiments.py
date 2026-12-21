"""Project-specific second-stage classifier and reviewed-count statistics."""
from math import isfinite
from typing import Literal
import numpy as np
from scipy.stats import chi2_contingency, fisher_exact, random_table, kruskal, ttest_ind, mannwhitneyu
from scipy.special import gammaln
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import f1_score
from sklearn.model_selection import StratifiedGroupKFold
from pydantic import BaseModel, Field
from fastapi import APIRouter
from .preprocessing import ImageFailure
from .schemas import STAGES, Stage

router=APIRouter(prefix='/api/experiments')


class Annotation(BaseModel):
    stage: Stage
    digest: str = Field(pattern='^[0-9a-f]{64}$')
    source: str = Field(pattern='^[0-9a-f]{64}$')
    features: list[float] | None = Field(None,max_length=222)
    scores: list[float] = Field(min_length=7,max_length=7)


class Fit(BaseModel):
    phases: Literal[4,7] = 7
    modality: Literal['brightfield','fluorescence']
    version: str = Field(max_length=80)
    rows: list[Annotation] = Field(max_length=20000)


@router.post('/fit')
def fit(request: Fit):
    classes = ['G1','S','G2','M'] if request.phases == 4 else list(STAGES)
    def label(row):
        return row.stage if row.stage in classes else 'M'

    unique={}
    for row in request.rows:
        if any(not isfinite(v) or not 0<=v<=1 for v in row.scores) or abs(sum(row.scores)-1)>.001:
            raise ImageFailure('SCORES','请使用当前模型重新分析，候选概率不完整。')
        if row.digest in unique and label(unique[row.digest])!=label(row):
            raise ImageFailure('CONFLICT','同一图像有不同人工标签，请先核对重复样本。')
        unique[row.digest]=row
    rows=list(unique.values())
    counts=np.bincount([classes.index(label(r)) for r in rows],minlength=len(classes))
    if (counts<3).any():
        missing='、'.join(f'{k} 缺 {3-n}' for k,n in zip(classes,counts) if n<3)
        raise ImageFailure('TRAIN_SIZE','每阶段至少需要 3 张不同的已确认图像：'+missing)
    scores = np.array([r.scores for r in rows])
    if request.phases == 4:
        scores = np.column_stack((scores[:, :3], scores[:, 3:].sum(axis=1)))
    x=np.log(np.maximum(scores,1e-6))
    from sklearn.preprocessing import StandardScaler
    from sklearn.pipeline import make_pipeline
    from sklearn.metrics import log_loss
    from scipy.optimize import minimize_scalar
    from .calibration import temperature_probabilities
    width=222 if request.modality=='brightfield' else 50
    feature_mode=all(len(r.features or [])==width for r in rows)
    if feature_mode:
        x=np.column_stack([x,[r.features for r in rows]])
        if not np.isfinite(x).all():
            raise ImageFailure('FEATURES','无效特征向量')
    y=np.array([classes.index(label(r)) for r in rows])
    groups=np.array([r.source for r in rows])
    def head():
        return make_pipeline(StandardScaler(),LogisticRegression(C=.25,class_weight='balanced',max_iter=1000))
    oof=np.zeros_like(scores)
    temperature=None
    pred=np.empty_like(y)
    evaluated=False
    if all(len(set(groups[y==i]))>=3 for i in range(len(classes))):
        for train,val in StratifiedGroupKFold(3,shuffle=True,random_state=73).split(x,y,groups):
            if len(set(y[train]))<len(classes):
                break
            oof[val]=head().fit(x[train],y[train]).predict_proba(x[val])
            pred[val]=oof[val].argmax(1)
        else:
            evaluated=True
            temperature=float(np.exp(minimize_scalar(
                lambda t:log_loss(y,temperature_probabilities(oof,np.exp(t))),
                bounds=(-1.5,2.5),method='bounded').x))
    fitted=head().fit(x,y)
    scaler,model=fitted[0],fitted[1]
    return dict(classes=classes,modality=request.modality,version=request.version,counts=counts.tolist(),
                temperature=temperature,width=width if feature_mode else 0,
                mean=scaler.mean_.tolist(),scale=scaler.scale_.tolist(),
                coef=model.coef_.tolist(),bias=model.intercept_.tolist(),n=len(y),
                digests=[r.digest for r in rows],sources=sorted(set(groups)),
                macro_f1=float(f1_score(y,pred,average='macro')) if evaluated else None,
                base_f1=float(f1_score(y,scores.argmax(1),average='macro')) if evaluated else None)


class Counts(BaseModel):
    rows:list[list[int]]=Field(min_length=2,max_length=5000)


@router.post('/compare')
def compare(data: Counts):
    if len(data.rows[0]) not in (2,4,7) or any(len(r)!=len(data.rows[0]) or any(v<0 or v>10**7 for v in r) for r in data.rows):
        raise ImageFailure('COUNTS','请提供一致的二列、四阶段或七阶段计数。')
    a=np.asarray(data.rows)
    a=a[:,a.sum(axis=0)>0]
    if a.shape[1]<2 or not a.sum(axis=1).all():
        return {'reason':'至少需要两个非空组与两种已采用阶段。'}
    chi,p,df,expected=chi2_contingency(a,correction=False)
    if expected.min() < 5:
        if a.shape == (2, 2):
            odds, p = fisher_exact(a)
            return dict(method='Fisher exact', p=float(p),
                        odds_ratio=float(odds) if isfinite(odds) else None)
        # Conditional on both margins; tables at least as improbable as observed.
        seed, draws = 73, 9999
        rng = np.random.default_rng(seed)
        observed = gammaln(a + 1).sum()
        extreme = 0
        batch = max(1, min(256, 500000 // a.size))
        for start in range(0, draws, batch):
            tables = random_table.rvs(a.sum(1), a.sum(0),
                                      size=min(batch, draws-start), random_state=rng)
            extreme += int(np.count_nonzero(gammaln(tables + 1).sum(axis=(1, 2)) >= observed - 1e-9))
        return dict(method='Monte Carlo Fisher–Freeman–Halton', p=(extreme+1)/(draws+1),
                    draws=draws, seed=seed)
    return dict(method='Pearson chi-square', chi=float(chi), p=float(p), df=int(df))


class Projection(BaseModel):
    vectors:list[list[float]]=Field(max_length=20000)
    signal:list[float]=Field(max_length=20000)
    groups:list[list[float]]=Field(max_length=500)
    probabilities: list[list[float] | None] = Field(default_factory=list, max_length=20000)
    signals: dict[str, list[float | None]] = Field(default_factory=dict, max_length=100)


@router.post('/projection')
def project(data:Projection):
    from sklearn.preprocessing import StandardScaler
    from sklearn.decomposition import PCA
    from sklearn.mixture import GaussianMixture
    pca=[]
    peaks=[]
    if data.vectors:
        width=len(data.vectors[0])
        if not 2<=width<=230 or any(len(v)!=width or not all(isfinite(x) for x in v) for v in data.vectors):
            raise ImageFailure('WIDTH','请使用同一通道的特征。')
        x=StandardScaler().fit_transform(data.vectors)
        if len(x)>1 and x.var()>0:
            pca=PCA(n_components=2,random_state=73).fit_transform(x).tolist()
    if not all(isfinite(v) for v in data.signal):
        raise ImageFailure('SIGNAL', '信号必须为有限数值。')
    if len(set(data.signal))>=5 and len(data.signal)>=20:
        x=np.asarray(data.signal)[:,None]
        model=GaussianMixture(2,random_state=73,n_init=3).fit(x)
        if model.converged_ and model.bic(x)<GaussianMixture(1,random_state=73).fit(x).bic(x):
            peaks=sorted(zip(model.means_.ravel().tolist(),model.weights_.tolist()))
    test = replicate_tests(data.groups)
    return dict(pca=pca, peaks=peaks, test=test, trajectory=cycle_trajectory(data, pca))


def replicate_tests(groups):
    if len(groups) < 2 or any(len(g) < 2 for g in groups):
        return None
    if not all(isfinite(v) for g in groups for v in g):
        raise ImageFailure('GROUPS', '重复级数据必须是有限数值。')
    h, p = (None, None)
    if len(set(sum(groups, []))) > 1:
        stat = kruskal(*groups)
        h, p = float(stat.statistic), float(stat.pvalue)
    summary = [dict(n=len(g), mean=float(np.mean(g)), sd=float(np.std(g, ddof=1))) for g in groups]
    result = dict(h=h, p=p, small=min(map(len, groups)) < 5, groups=summary)
    if len(groups) == 2:
        # Welch is undefined when both groups have zero within-group variance.
        welch = None
        if any(g['sd'] > 0 for g in summary):
            t = ttest_ind(*groups, equal_var=False)
            if isfinite(t.statistic) and isfinite(t.pvalue):
                welch = dict(t=float(t.statistic), p=float(t.pvalue))
        u = mannwhitneyu(*groups, alternative='two-sided', method='auto')
        result.update(welch=welch, mann_whitney=dict(u=float(u.statistic), p=float(u.pvalue)),
                      difference=summary[1]['mean']-summary[0]['mean'])
    return result


def cycle_trajectory(data, pca):
    """Probability-derived circular ordering with conservative feature-neighbor refinement."""
    n = len(data.vectors)
    if not n and not data.probabilities:
        return None
    if (data.probabilities and len(data.probabilities) != n) or any(len(v) != n for v in data.signals.values()):
        raise ImageFailure('ALIGNMENT', '概率、特征与信号必须逐细胞对齐。')
    centers = (np.arange(7) + .5) * (2*np.pi/7)
    vectors, indices = [], []
    points = [None] * n
    for i, row in enumerate(data.probabilities):
        if row is None:
            continue
        if len(row) not in (4, 7) or any(not isfinite(v) or v < 0 for v in row) or abs(sum(row)-1) > .001:
            raise ImageFailure('SCORES', '需要有效的四阶段或七阶段校准概率。')
        angles = centers if len(row) == 7 else [*centers[:3], np.mean(centers[3:])]
        z = np.dot(np.asarray(row)/sum(row), np.exp(1j*np.asarray(angles)))
        if abs(z) < 1e-10:
            continue
        indices.append(i)
        vectors.append(z)
    z = np.asarray(vectors, dtype=complex)
    refined = z.copy()
    if len(z) > 1:
        from sklearn.neighbors import NearestNeighbors
        from sklearn.preprocessing import StandardScaler
        x = StandardScaler().fit_transform(np.asarray(data.vectors)[indices])
        # Nearby morphologies can shift the phase slightly. Preserve the original
        # probability resultant length, and limit movement to a quarter sector.
        if x.shape[1] and x.var() > 0:
            neighbors = NearestNeighbors(n_neighbors=min(9, len(z))).fit(x)
            dist, ids = neighbors.kneighbors(x)
            weights = 1 / (1 + dist)
            local = np.sum(z[ids]*weights, axis=1)/weights.sum(axis=1)
            shift = np.angle((.85*z + .15*local)/z)
            refined = z * np.exp(1j*np.clip(shift, -np.pi/14, np.pi/14))
    for i, original, value in zip(indices, z, refined):
        theta = float(np.angle(value) % (2*np.pi))
        if theta >= 2*np.pi:
            theta = 0.
        points[i] = dict(theta=theta, pseudotime=theta*100/(2*np.pi), r=min(1., float(abs(original))))
    unsupervised = feature_ring(pca, n)
    return dict(points=points, trends=trajectory_trends(points, data.signals),
                unsupervised_points=unsupervised,
                trends_unsupervised=trajectory_trends(unsupervised, data.signals),
                agreement=circular_agreement(points, unsupervised),
                unsupervised_method="Standardized measured features, PCA PC1/PC2 polar angle",
                alignment="Raw PCA angle; origin and direction are arbitrary; no labels or probabilities used",
                method="Probability circular mean + local feature refinement",
                bins=28, smoothing="Circular 3-bin moving mean; empty windows omitted")


def trajectory_trends(points, signals):
    trends = {}
    # Circular three-bin moving mean of observed signal values; empty windows are absent.
    for key, values in signals.items():
        sums, counts = np.zeros(28), np.zeros(28, dtype=int)
        for point, v in zip(points, values):
            if point is not None and v is not None and isfinite(v):
                k = min(27, int(point['pseudotime']*28/100))
                sums[k] += v
                counts[k] += 1
        smooth_sum = sums + np.roll(sums, 1) + np.roll(sums, -1)
        smooth_count = counts + np.roll(counts, 1) + np.roll(counts, -1)
        trends[key] = [dict(pseudotime=(i+.5)*100/28, n=int(c),
                            value=float(smooth_sum[i]/c) if c else None)
                       for i, c in enumerate(smooth_count)]
    return trends


def feature_ring(pca, n):
    """Polar ordering in centered PCA space; no class labels or scores."""
    points = [None] * n
    if not len(pca):
        return points
    coordinates = np.asarray(pca, dtype=float)
    coordinates -= coordinates.mean(axis=0)
    radii = np.linalg.norm(coordinates, axis=1)
    maximum = float(radii.max())
    if maximum <= 1e-12:
        return points
    for i, ((x, y), radius) in enumerate(zip(coordinates, radii)):
        if radius <= maximum * 1e-12:
            continue  # Angle at the PCA center is undefined.
        theta = float(np.arctan2(y, x) % (2 * np.pi))
        if theta >= 2 * np.pi:
            theta = 0.
        points[i] = dict(theta=theta, pseudotime=theta * 100 / (2 * np.pi),
                         r=.2 + .8 * float(radius / maximum))
    return points


def circular_agreement(supervised, unsupervised):
    """Jammalamadaka–Sarma circular correlation on matched, defined angles."""
    pairs = [(a['theta'], b['theta']) for a, b in zip(supervised, unsupervised)
             if a is not None and b is not None]
    n = len(pairs)
    correlation = None
    if n >= 3:
        angles = np.asarray(pairs)
        means = np.exp(1j * angles).mean(axis=0)
        if np.all(np.abs(means) > 1e-10):
            centered = np.sin(angles - np.angle(means))
            denominator = np.prod(np.linalg.norm(centered, axis=0))
            if denominator > 1e-12:
                correlation = float(np.clip(np.dot(*centered.T) / denominator, -1, 1))
    return dict(circular_corr=correlation, n=n,
                method="Jammalamadaka–Sarma circular correlation; null for undefined or n < 3")
