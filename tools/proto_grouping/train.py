import json,numpy as np
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
X=json.load(open('train.json'));T=json.load(open('test.json'))
files=sorted(set(r['file'] for r in X))
w={'letters_2026-12-06.json':'w1','letters_2026-12-07.json':'w1','letters_2026-12-10.json':'w1','letters_2026-12-08.json':'w2','letters_2026-12-10b.json':'w2'}
def arr(rs): return np.array([r['x'] for r in rs]),np.array([r['y'] for r in rs])
models={'logreg':lambda:make_pipeline(StandardScaler(),LogisticRegression(max_iter=2000)),'forest':lambda:RandomForestClassifier(300,min_samples_leaf=2,random_state=0),'gb':lambda:GradientBoostingClassifier(random_state=0)}
for name,mk in models.items():
    out=[]
    for held in ['w1','w2']:
        tr=[r for r in X if w[r['file']]!=held];te=[r for r in X if w[r['file']]==held]
        m=mk().fit(*arr(tr));Xa,ya=arr(te);p=m.predict(Xa)
        # per drawing all strokes right
        dr={}
        for r,pp in zip(te,p): dr.setdefault((r['file'],r['n']),[]).append(pp==r['y'])
        out.append((held,round((p==ya).mean(),4),round(np.mean([all(v) for v in dr.values()]),3),len(dr)))
    print(name,out)
m=RandomForestClassifier(300,min_samples_leaf=2,random_state=0).fit(*arr(X))
P=m.predict_proba(np.array([r['x'] for r in T]))[:,1]
json.dump([{'n':r['n'],'i':r['i'],'p':round(float(p),3)} for r,p in zip(T,P)],open('pred.json','w'))
print('importances',[round(float(v),3) for v in m.feature_importances_])
