import type { Creative, Industry } from '@/types'

type Seed = [string, Creative['type'], Industry | '通用', number, number, number, string, string]

const seeds: Seed[] = [
  ['探店实拍·招牌特写竖版', 'video', '餐饮美食', 0.94, 0.034, 1.12, '00:18', '#ff7d4d'],
  ['后厨现炒过程记录', 'video', '餐饮美食', 0.86, 0.029, 1.05, '00:24', '#f5a623'],
  ['双人套餐九宫格图文', 'image', '餐饮美食', 0.78, 0.024, 1.18, '单图', '#ffb400'],
  ['深夜烧烤烟火气实拍', 'video', '餐饮美食', 0.91, 0.037, 1.08, '00:15', '#d45b3a'],
  ['五星酒店客房环绕镜头', 'video', '酒店民宿', 0.92, 0.025, 1.2, '00:22', '#4a7dff'],
  ['民宿院子航拍全景', 'video', '酒店民宿', 0.88, 0.027, 1.15, '00:28', '#5c8f6b'],
  ['限时特惠房价海报', 'image', '酒店民宿', 0.7, 0.019, 1.22, '单图', '#2f6fd0'],
  ['密室内沉浸体验片段', 'video', '休闲娱乐', 0.9, 0.038, 1.1, '00:16', '#8b5cf6'],
  ['KTV包厢欢聚场景', 'video', '休闲娱乐', 0.8, 0.031, 1.04, '00:20', '#e0509a'],
  ['美容护理前后对比', 'image', '美容美发', 0.85, 0.03, 1.16, '组图', '#e88fb0'],
  ['发型改造全过程', 'video', '美容美发', 0.93, 0.035, 1.14, '00:19', '#bd6b8e'],
  ['健身训练成果展示', 'video', '健身运动', 0.87, 0.026, 1.08, '00:21', '#2f8f83'],
  ['私教课程体验邀请', 'image', '健身运动', 0.74, 0.022, 1.12, '单图', '#3aa89b'],
  ['景区实拍打卡路线', 'video', '旅游景区', 0.89, 0.028, 1.1, '00:32', '#3d9e78'],
  ['亲子游玩套票介绍', 'image', '旅游景区', 0.76, 0.025, 1.14, '组图', '#f0a83c'],
  ['学员真实提分案例', 'video', '教育培训', 0.83, 0.021, 1.05, '00:26', '#4d6fd0'],
  ['洗车养护前后对比', 'video', '汽车服务', 0.81, 0.019, 1.02, '00:17', '#3d6f9e'],
  ['家政服务流程实拍', 'video', '生活服务', 0.84, 0.027, 1.06, '00:20', '#5b9bd5'],
  ['商超折扣爆品合集', 'image', '零售购物', 0.79, 0.032, 1.2, '组图', '#e05a4f'],
  ['通用品牌口播模板', 'video', '通用', 0.62, 0.018, 0.92, '00:15', '#8899aa'],
  ['通用门店环境展示', 'image', '通用', 0.68, 0.021, 0.98, '单图', '#9aa8b8'],
]

export const CREATIVES: Creative[] = seeds.map((s, i) => ({
  id: `cr-${String(i + 1).padStart(2, '0')}`,
  name: s[0],
  type: s[1],
  industry: s[2],
  quality: s[3],
  ctrBase: s[4],
  appeal: s[5],
  duration: s[6],
  tint: s[7],
}))

export function getCreative(id: string): Creative | undefined {
  return CREATIVES.find((c) => c.id === id)
}

export function creativesFor(industry: Industry): Creative[] {
  return [...CREATIVES.filter((c) => c.industry === industry), ...CREATIVES.filter((c) => c.industry === '通用')]
}
