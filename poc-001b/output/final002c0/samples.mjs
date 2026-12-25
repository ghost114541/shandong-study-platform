import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const p = text => ({type:'paragraph',content:[{type:'text',text}]})
const doc = (...lines) => ({type:'doc',content:lines.map(x => typeof x === 'string' ? p(x) : x)})
const math = latex => ({type:'blockMath',attrs:{latex}})
const table = rows => ({type:'table',content:rows.map(row => ({
  type:'tableRow',content:row.map(x => ({type:'tableCell',content:[p(x)]}))
}))})
const image = (id,alt) => ({type:'image',attrs:{src:'attachment:'+id,alt}})
const score = units => units == null ? {state:'unknown'} : {
  state:'known',score_units:units,evidence:{
    paper_id:'synthetic',paper_file_id:'mock',page:1,basis:'fixture only',
    checked_on:'2026-12-01',method:'synthetic'
  }
}
const part = (id,text,a,why,units) => ({
  id,prompt:doc(text),answer:doc(a),analysis:doc(why),original_score:score(units)
})
export const cases = []
function add(id,subject,question_type,stem,a,why,parts=[],units) {
  const attachments = stem.content.filter(b=>b.type==='image').map(b=>{
    const key=b.attrs.src.slice(11)
    const bytes=readFileSync(new URL(key+'.png',import.meta.url))
    const sha256=createHash('sha256').update(bytes).digest('hex')
    b.attrs.src='attachment:sha256-'+sha256
    return {id:'sha256-'+sha256,media_type:'image/png',byte_size:bytes.length,sha256}
  })
  cases.push({id,subject,content:{schema_version:3,question_type,stem,
    original_score:score(units),parts_cover_total:!!parts.length,unmapped_scores:[],
    answer:a?doc(a):null,analysis:why?doc(why):null,parts,attachments}})
}
add('C01','数学','单选',doc('求 5 的平方。','A. 10','B. 25','C. 50'),'B','五乘五等于二十五。')
add('C02','数学','多选',doc('选出所有质数。','A. 2','B. 9','C. 11'),'A、C','九有因数三，二和十一各只有两个正因数。')
add('C03','数学','填空',doc('把 17 除以 5，商为①___，余数为②___。'),'①3，②2','17 = 5 × 3 + 2，余数小于除数。')
add('C04','数学','计算',doc('给定函数',math('f(x)=2x+3')),null,null,[
  part('a','求 f(4)。','11','先算 2×4，再加 3。',125),
  part('b','解 f(x)=1。','x = −1','先减 3 得 2x = −2，再除以 2。',175)])
add('C05','物理','计算',doc('小车沿直线匀速行驶，6 秒走了 24 米。'),null,null,[
  part('a','求速度大小。','4 米/秒','路程除以时间。',25),
  part('b','再走 3 秒，新增路程是多少？','12 米','速度乘以新增时间。')])
add('C06','语文','阅读',doc('渡口撤了。爷爷每天还把长凳擦干。雨停时，等校车的孩子们坐了满满一排。'),null,null,[
  part('a','哪处写出了坚持？','每天还把长凳擦干。','“每天”说明动作反复。'),
  part('b','末句如何回应首句？','渡口停用，长凳仍能帮人。','等车的孩子点明了新用途。')])
const passage='At dawn Mina moved the seedlings indoors. By noon the wind had broken the garden fence.'
add('C07a','英语','阅读单选',doc(passage,'When did Mina move the seedlings?','A. At dawn','B. At noon'),'A','首句给出搬动时间。')
add('C07b','英语','阅读单选',doc(passage,'What broke the fence?','A. Rain','B. Wind'),'B','第二句指出原因。')
add('C08','英语','完形',doc('The box was too (1) to lift alone. I called Jo to (2) me.'),null,null,[
  part('g1','(1) A. heavy  B. empty','A','搬不动与重量呼应。'),
  part('g2','(2) A. delay  B. help','B','独自搬不动，需要协助。')])
add('C09','英语','七选五',doc('Choose five sentences. Use each at most once.',
  'I found a locked tin. (1) It fit the lock. (2) Inside lay a map. (3) I walked to that bridge. (4) I took the note home. (5)',
  'A. A key lay beside it.','B. I opened the tin.','C. A red circle marked a bridge.',
  'D. Under it I found a note.','E. At home I read it aloud.','F. The pilot landed safely.','G. Whales dive deep.'),
  '①A ②B ③C ④D ⑤E','依次由钥匙、打开盒子、地图标记、桥下纸条、回家朗读衔接。')
add('C10','物理','实验',doc('理想电表，直流电源接图中两端，电阻恒定。',image('C10','电流表串联，电压表并联在 R 两端'),
  table([['电压/V','电流/A'],['2','0.2'],['4','0.4']])),null,null,[
  part('a','电压表与 R 如何连接？','并联','两端分别接在相同节点。'),
  part('b','求 R 并核对两次结果。','均为 10 Ω','两行分别相除，2/0.2 = 4/0.4。')])
add('C11','化学','实验',doc('密闭瓶 X 内石灰石与稀盐酸反应，导管通入 Y 中澄清石灰水，少量气体使其变浑浊。',
  image('C11','X 接导管，出口浸入 Y 液面下'),'补全 X 中反应式并解释 Y 中现象。',math('\\mathrm{CaCO_3+2HCl\\rightarrow ?}')),
  'CaCl₂ + H₂O + CO₂↑','二氧化碳与氢氧化钙反应生成碳酸钙沉淀。')
add('C12','生物','材料分析',doc('同批种子随机均分，温度和供氧相同。湿纸组 40 粒萌发 34 粒，干纸组 40 粒萌发 2 粒。'),null,null,[
  part('a','湿纸组萌发率是多少？','85%','34 除以 40。'),
  part('b','结果支持什么推断？','本条件下湿纸更利于萌发。','两组含水条件不同，不能推出水越多越好。')])
add('C13','历史','多材料',doc('虚构港镇档案。材料一，春季议事簿记“拟建新仓”。','材料二，秋季账簿记“付新仓木料款”。'),null,null,[
  part('a','两则材料共同支持什么判断？','建仓由提议推进至采购。','由拟议到付款有时间顺序。'),
  part('b','能否据此判定完工？','不能。','还缺验收或入库记录。')])
add('C14','地理','图表分析',doc('虚构岛屿站点图，北向及线段比例尺见图。',image('C14','A 西 B 东，间距为两段比例尺'),
  table([['站点','季降水/mm'],['A','140'],['B','95']])),null,null,[
  part('a','B 在 A 哪一方，直线距离多少？','正东约 10 km','两段比例尺，每段 5 km。'),
  part('b','两站季降水相差多少？','45 mm','用 140 减 95。')])
add('C15','思想政治','开放论述',doc('社区拟调整阅览室开放时间。请提出一项居民参与方案并说明如何保障公平。'),
  '示例：线上征询并设纸质意见箱，公开汇总和采纳理由。','参与渠道可操作、覆盖不同人群、反馈可追踪，逐项评价；允许其他有依据的方案。')
add('C16','数学','跨页应用',doc('第1页：中午水箱有 18 L 水，无进水。','第2页：以 2 L/min 排水 4 min，还剩多少？'),
  '10 L','先算排出 8 L，再从初始水量中减去。')
export const regions=[0,1].map(page_index=>({page_index,rect:[0.02,0.2,0.98,0.55]}))
