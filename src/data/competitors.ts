import type { Competitor } from '@/types'

/** 虚拟广告代理公司，参与同一人群/地区的竞价 */
export const COMPETITORS: Competitor[] = [
  { id: 'cp-1', name: '云图全国效果营销', type: '全国大型代理', budget: 28_000_000, bidFactor: 1.28, industries: ['餐饮美食', '零售购物', '生活服务'], cities: ['北京市', '上海市', '深圳市', '广州市', '杭州市', '成都市'] },
  { id: 'cp-2', name: '同城引力本地生活', type: '区域运营公司', budget: 16_000_000, bidFactor: 1.12, industries: ['餐饮美食', '休闲娱乐', '美容美发'], cities: ['广州市', '深圳市', '东莞市', '佛山市', '珠海市'] },
  { id: 'cp-3', name: '食刻餐饮投放团队', type: '垂直行业团队', budget: 12_000_000, bidFactor: 1.34, industries: ['餐饮美食'], cities: ['北京市', '上海市', '成都市', '武汉市', '长沙市', '重庆市'] },
  { id: 'cp-4', name: '住客旅宿增长机构', type: '垂直行业团队', budget: 9_500_000, bidFactor: 1.18, industries: ['酒店民宿', '旅游景区'], cities: ['三亚市', '昆明市', '杭州市', '厦门市', '桂林市'] },
  { id: 'cp-5', name: '万象同城推客', type: '全国大型代理', budget: 22_000_000, bidFactor: 1.05, industries: ['美容美发', '健身运动', '教育培训', '汽车服务'], cities: ['上海市', '北京市', '南京市', '苏州市', '西安市'] },
  { id: 'cp-6', name: '新场景营销工作室', type: '区域运营公司', budget: 7_200_000, bidFactor: 0.96, industries: ['休闲娱乐', '零售购物', '生活服务'], cities: ['郑州市', '济南市', '合肥市', '长沙市', '青岛市'] },
]
