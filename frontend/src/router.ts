import {createRouter,createWebHashHistory} from 'vue-router';
import Workspace from './components/Workspace.vue';
import AnalysisLab from './components/AnalysisLab.vue';
import FluorescenceLab from './components/FluorescenceLab.vue';
import ModelTraining from './components/ModelTraining.vue';
if(['#studio','#atlas','#analysis','#fluorescence','#training'].includes(location.hash))history.replaceState(null,'',location.pathname+location.search+'#/'+location.hash.slice(1));
export const router=createRouter({history:createWebHashHistory(),routes:[{path:'/',redirect:'/studio'},{path:'/studio',name:'studio',component:Workspace},{path:'/atlas',redirect:'/studio'},{path:'/analysis',name:'analysis',component:AnalysisLab},{path:'/fluorescence',name:'fluorescence',component:FluorescenceLab},{path:'/training',name:'training',component:ModelTraining},{path:'/:pathMatch(.*)*',redirect:'/studio'}]});
