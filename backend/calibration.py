"""Scalar temperature calibration and explicit selective-prediction policy."""
import numpy as np
from scipy.optimize import minimize_scalar
from sklearn.metrics import log_loss

def temperature_probabilities(probabilities, temperature=1.0):
    logits = np.log(np.clip(probabilities, 1e-12, 1)) / temperature
    logits -= logits.max(axis=1, keepdims=True)
    exp = np.exp(logits)
    return exp / exp.sum(axis=1, keepdims=True)

def fit_temperature(y, probabilities):
    result = minimize_scalar(lambda log_t: log_loss(y, temperature_probabilities(probabilities, np.exp(log_t)), labels=list(range(7))), bounds=(-1.5, 2.5), method='bounded')
    return float(np.exp(result.x))

def reliability(y, probabilities):
    confidence = probabilities.max(axis=1)
    correct = probabilities.argmax(axis=1) == y
    bins = []
    for lo in np.linspace(0, .9, 10):
        selected = (confidence >= lo) & (confidence < lo + .1 + (1e-8 if lo > .89 else 0))
        count = int(selected.sum())
        bins.append({'lower':round(float(lo),1),'count':count,'probability':float(confidence[selected].mean()) if count else None,'accuracy':float(correct[selected].mean()) if count else None})
    ece = sum(b['count'] * abs(b['accuracy']-b['probability']) for b in bins if b['count']) / len(y)
    return {'log_loss':float(log_loss(y, probabilities, labels=list(range(7)))),'top_label_ece':ece,'bins':bins}

def fit_policy(y, p):
    """Choose class thresholds on policy validation only; require Wilson lower bound >= .8."""
    rules = {}
    for k in range(7):
        rule = {'threshold':None,'support':0,'precision':None,'wilson_lower':None}
        for threshold in np.arange(.5, 1, .01):
            mask = (p.argmax(axis=1)==k) & (p[:,k]>=threshold)
            n = int(mask.sum())
            if n < 30: continue
            precision = float((y[mask]==k).mean()); z=1.96
            lower=(precision+z*z/(2*n)-z*np.sqrt(precision*(1-precision)/n+z*z/(4*n*n)))/(1+z*z/n)
            if lower>=.8:
                rule={'threshold':round(float(threshold),2),'support':n,'precision':precision,'wilson_lower':float(lower)};break
        rules[str(k)]=rule
    return {'target_precision_lower_bound':.8,'minimum_policy_support':30,'rules':rules,'note':'Within-dataset validation only; does not establish external reliability'}

def policy_report(y,p,policy):
    accepted=np.array([policy['rules'][str(k)]['threshold'] is not None and float(row[k])>=policy['rules'][str(k)]['threshold'] for k,row in zip(p.argmax(axis=1),p)])
    return {'count':int(accepted.sum()),'coverage':float(accepted.mean()),'accuracy':float((p.argmax(axis=1)[accepted]==y[accepted]).mean()) if accepted.any() else None}
