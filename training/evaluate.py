import numpy as np
from sklearn.metrics import accuracy_score, balanced_accuracy_score, f1_score, classification_report, confusion_matrix
from backend.schemas import STAGES
def report(y,p,classes):
    pred=p.argmax(axis=1)
    return {'accuracy':accuracy_score(y,pred),'macro_f1':f1_score(y,pred,labels=list(range(len(classes))),average='macro',zero_division=0),
        'balanced_accuracy':balanced_accuracy_score(y,pred),'confusion_matrix':confusion_matrix(y,pred,labels=list(range(len(classes)))).tolist(),
        'classes':classes,'per_class':classification_report(y,pred,labels=list(range(len(classes))),target_names=classes,output_dict=True,zero_division=0)}
def evaluate(y,p):
    p4=np.column_stack([p[:,:3],p[:,3:].sum(axis=1)])
    return {'seven':report(y,p,STAGES),'four':report(np.minimum(y,3),p4,['G1','S','G2','M'])}
