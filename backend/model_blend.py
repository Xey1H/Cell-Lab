"""Fixed probability blend. Weight is selected only on the selection subset."""
import numpy as np
class ProbabilityBlend:
    def __init__(self,baseline,spatial,weight):
        self.baseline=baseline;self.spatial=spatial;self.weight=weight
    def predict_proba(self,x):
        return (1-self.weight)*self.baseline.predict_proba(x[:,:20])+self.weight*self.spatial.predict_proba(x)
    @property
    def feature_importances_(self):
        old=np.pad(self.baseline.feature_importances_,(0,len(self.spatial.feature_importances_)-20))
        return (1-self.weight)*old+self.weight*self.spatial.feature_importances_
    def get_params(self):
        return {'method':'weighted probability blend','spatial_weight':self.weight,'baseline_input_features':20,'spatial_input_features':len(self.feature_importances_)}
