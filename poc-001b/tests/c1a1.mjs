import { cases } from '../output/final002c0/samples.mjs'
import assert from 'node:assert/strict'

const source = id => cases.find(x => x.id === id).content
const para = text => ({type:'paragraph',content:[{type:'text',text}]})
const doc = (...lines) => ({type:'doc',content:lines.map(t=>typeof t==='string'?para(t):t)})
const math = (latex,type='inlineMath') => ({type,attrs:{latex}})
const image = id => source(id).stem.content.find(x=>x.type==='image')
const q = (question_type,answer,...lines) => ({
 ...source('C01'),question_type,answer:answer?doc(answer):null,analysis:null,stem:doc(...lines)
})
const pictures = mixed => ({
 ...q('单选','A','哪幅图中有电表？',mixed?'A. 电路':'A.',image('C10'),mixed?'B. 地图':'B.',image('C14')),
 attachments:[...source('C10').attachments,...source('C14').attachments]
})
export const legal = [
 q('单选','B','材料分三节','A. 入巷','B. 候车','C. 到站','哪节写等待？','A. 第一节','B. 第二节'),
 q('单选','A','实验步骤','A. 记录初温','B. 加热','先做什么？','A. 测温','B. 加热'),
 q('史料分析','两地都设集市','东城记','A. 设市','B. 造桥','西城记','A. 修渠','B. 设市','概括共同点。'),
 q('英语阅读','A','A. Lea arrived at noon.','B. Jo came at six in the evening.','Who came first?','A. Lea','B. Jo'),
 q('简答','北侧','A. 北侧有树','B. 南侧有井','树在哪侧？'),
 {...q('单选',null,'各问独立选择。'),parts:[1,2].map(n=>({id:'step'+n,prompt:doc('选出数字'+n,'A. 1','B. 2','C. 3','D. 4'),answer:doc(n===1?'A':'B'),analysis:null,original_score:{state:'unknown'}}))},
 q('单选','A','选出真命题','A. 若水温为十度，','则高于零度。','B. 一大于二。'),
 q('单选','A','选出等于三的式子',{...para('A. '),content:[...para('A. ').content,math('1+2')]},'B.',math('2+2','blockMath')),
 pictures(false),pictures(true),
 q('填空','春季（①气温回升 ②草木萌发）','冬季之后是①___。'),
 q('开放题','可从声音或色彩切入。','用一句话描写清晨。形式自定。')
]
export async function differences(call){
 const diff=async (n,change,re)=>{
   const previous=legal[n-1],content=structuredClone(previous)
   change(content.stem.content,content)
   const f=await call('inspect_context',{content,previous})
   assert.deepEqual(f.errors,[])
   assert.deepEqual(f.notes,[])
   assert.match(f.risks.join(' '),re)
   console.log('DIFF L'+n,JSON.stringify(f))
 }
 await diff(7,b=>b[2]=para('则低于零度。'),/改写/)
 await diff(8,b=>b[1].content[1].attrs.latex='1+3',/改写/)
 await diff(8,b=>b[3].attrs.latex='2+1',/改写/)
 for(const n of [9,10]) await diff(n,b=>{[b[2],b[4]]=[b[4],b[2]]},/改写/)
 await diff(6,(_,c)=>c.parts.reverse(),/小问顺序/)
 await diff(7,b=>b.push(...b.splice(1,2)),/改写/)
 await diff(8,b=>{b.push(b.splice(1,1)[0]);b.at(-1).content[1].attrs.latex='5'},/改写/)
 const bad=structuredClone(legal[5])
 bad.parts[1].id=bad.parts[0].id
 assert.match((await call('inspect_context',{content:bad})).errors.join(''),/小问 ID/)
 console.log('STRUCTURE duplicate part ID errors')
}
