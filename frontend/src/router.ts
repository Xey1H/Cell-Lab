import {createRouter,createWebHashHistory} from 'vue-router';
import GuideLab from './components/GuideLab.vue';
import FieldLab from './components/FieldLab.vue';
import Workspace from './components/Workspace.vue';
import AnalysisLab from './components/AnalysisLab.vue';

import ModelTraining from './components/ModelTraining.vue';
if(['#studio','#atlas','#analysis','#fluorescence','#training'].includes(location.hash))history.replaceState(null,'',location.pathname+location.search+'#/'+location.hash.slice(1));
export const router=createRouter({history:createWebHashHistory(),routes:[
  {path:'/',redirect:to=>['sample','view','stage','mode'].some(k=>k in to.query||new URLSearchParams(location.search).has(k))?'/studio':'/field'},
  {path:'/field',name:'field',component:FieldLab},
  {path:'/studio',name:'studio',component:Workspace,props:to=>({modality:to.query.channel==='fluorescence'?'fluorescence':'brightfield'})},
  {path:'/fluorescence',redirect:to=>({path:'/studio',query:{...to.query,channel:'fluorescence'}})},
  {path:'/atlas',redirect:'/studio'},
  {path:'/analysis',name:'analysis',component:AnalysisLab},
  {path:'/training',name:'training',component:ModelTraining},
  {path:'/guide',name:'guide',component:GuideLab},
  {path:'/:pathMatch(.*)*',redirect:'/field'}
]});
router.beforeEach(to=>to.name==='analysis'&&to.query.evaluation?{path:'/training',query:to.query}:true);
