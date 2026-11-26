import type { Industry } from '@/types'

export interface IndustryBenchmark {
  baseCtr: number
  baseCvr: number
  avgTicket: number
  competition: number
  cpcBase: number
  peakHours: number[]
  weekendBoost: number
  profitMargin: number
  interestPool: string[]
}

/** 行业基准：点击→下单转化率、客单价与竞价基准，共同决定模拟 ROI */
export const INDUSTRY_BENCHMARK: Record<Industry, IndustryBenchmark> = {
  餐饮美食: {
    baseCtr: 0.028, baseCvr: 0.054, avgTicket: 128, competition: 1.28, cpcBase: 1.45,
    peakHours: [11, 12, 17, 18, 19, 20], weekendBoost: 1.18, profitMargin: 0.42,
    interestPool: ['美食探店', '火锅烧烤', '本地生活', '优惠券', '下午茶'],
  },
  酒店民宿: {
    baseCtr: 0.021, baseCvr: 0.020, avgTicket: 468, competition: 1.15, cpcBase: 1.92,
    peakHours: [10, 14, 20, 21, 22], weekendBoost: 1.42, profitMargin: 0.35,
    interestPool: ['周末出游', '酒店预订', '民宿', '短途旅行', '亲子度假'],
  },
  休闲娱乐: {
    baseCtr: 0.032, baseCvr: 0.036, avgTicket: 168, competition: 1.08, cpcBase: 1.28,
    peakHours: [13, 14, 15, 19, 20, 21, 22], weekendBoost: 1.55, profitMargin: 0.48,
    interestPool: ['剧本杀', 'KTV', '密室逃脱', '夜生活', '桌游'],
  },
  美容美发: {
    baseCtr: 0.026, baseCvr: 0.027, avgTicket: 298, competition: 1.34, cpcBase: 1.75,
    peakHours: [10, 11, 14, 15, 16, 18], weekendBoost: 1.25, profitMargin: 0.55,
    interestPool: ['护肤', '美甲', '医美', '发型设计', '轻医美'],
  },
  健身运动: {
    baseCtr: 0.022, baseCvr: 0.020, avgTicket: 388, competition: 1.02, cpcBase: 1.66,
    peakHours: [7, 8, 18, 19, 20, 21], weekendBoost: 1.2, profitMargin: 0.5,
    interestPool: ['健身', '瑜伽', '减肥塑形', '游泳', '私教'],
  },
  旅游景区: {
    baseCtr: 0.024, baseCvr: 0.039, avgTicket: 218, competition: 1.12, cpcBase: 1.58,
    peakHours: [9, 10, 11, 14, 15], weekendBoost: 1.48, profitMargin: 0.38,
    interestPool: ['周边游', '景点门票', '亲子乐园', '露营', '打卡'],
  },
  教育培训: {
    baseCtr: 0.019, baseCvr: 0.017, avgTicket: 688, competition: 1.42, cpcBase: 2.36,
    peakHours: [12, 13, 18, 19, 20], weekendBoost: 1.32, profitMargin: 0.58,
    interestPool: ['少儿教育', '考研', '职业培训', '艺术培训', '英语'],
  },
  汽车服务: {
    baseCtr: 0.017, baseCvr: 0.031, avgTicket: 328, competition: 1.18, cpcBase: 2.15,
    peakHours: [10, 11, 15, 16, 17], weekendBoost: 1.15, profitMargin: 0.45,
    interestPool: ['洗车养车', '汽车美容', '维修保养', '新能源车', '租车'],
  },
  生活服务: {
    baseCtr: 0.025, baseCvr: 0.043, avgTicket: 158, competition: 1.06, cpcBase: 1.32,
    peakHours: [9, 10, 11, 14, 15, 16], weekendBoost: 1.22, profitMargin: 0.52,
    interestPool: ['家政保洁', '维修服务', '搬家', '洗衣', '宠物'],
  },
  零售购物: {
    baseCtr: 0.03, baseCvr: 0.056, avgTicket: 186, competition: 1.22, cpcBase: 1.38,
    peakHours: [12, 13, 18, 19, 20, 21], weekendBoost: 1.3, profitMargin: 0.4,
    interestPool: ['商超优惠', '生鲜配送', '折扣特卖', '母婴用品', '数码'],
  },
}

export const ALL_INTERESTS = Array.from(
  new Set(Object.values(INDUSTRY_BENCHMARK).flatMap((b) => b.interestPool)),
)

export const ALL_INTENTS = ['近期有搜索行为', '近期浏览过门店', '领取过优惠券', '近期有购买行为', '高意向人群']

export interface CityBenchmark {
  tier: string
  competition: number
  traffic: number
  cpcFactor: number
}

const TIER1: CityBenchmark = { tier: '一线', competition: 1.42, traffic: 1.35, cpcFactor: 1.5 }
const NEW_TIER1: CityBenchmark = { tier: '新一线', competition: 1.2, traffic: 1.12, cpcFactor: 1.2 }
const TIER2: CityBenchmark = { tier: '二线', competition: 1.0, traffic: 0.92, cpcFactor: 1.0 }
const TIER3: CityBenchmark = { tier: '三线及以下', competition: 0.82, traffic: 0.7, cpcFactor: 0.82 }

const TIER1_CITIES = ['北京市', '上海市', '深圳市', '广州市']
const NEW_TIER1_CITIES = [
  '杭州市', '成都市', '武汉市', '重庆市', '南京市', '苏州市', '西安市', '长沙市', '郑州市', '天津市',
  '青岛市', '宁波市', '东莞市', '佛山市', '合肥市', '福州市', '厦门市', '济南市',
]
const TIER2_CITIES = [
  '昆明市', '贵阳市', '南宁市', '珠海市', '中山市', '无锡市', '常州市', '温州市', '嘉兴市',
  '大连市', '沈阳市', '哈尔滨市', '长春市', '石家庄市', '太原市', '南昌市', '兰州市',
  '海口市', '三亚市', '洛阳市', '烟台市', '宜昌市', '株洲市', '绵阳市', '包头市',
]

const cityBenchmarkMap: Record<string, CityBenchmark> = {}
for (const name of TIER1_CITIES) cityBenchmarkMap[name] = TIER1
for (const name of NEW_TIER1_CITIES) cityBenchmarkMap[name] = NEW_TIER1
for (const name of TIER2_CITIES) cityBenchmarkMap[name] = TIER2

export function getCityBenchmark(cityName: string): CityBenchmark {
  return cityBenchmarkMap[cityName] ?? TIER3
}

/** 节假日与季节需求系数（按月份），驱动酒店/旅游行业波动 */
export const MONTH_DEMAND: Record<number, Record<string, number>> = {
  1: { 酒店民宿: 1.15, 旅游景区: 1.2, 休闲娱乐: 1.1 },
  2: { 酒店民宿: 1.3, 旅游景区: 1.35, 休闲娱乐: 1.15, 餐饮美食: 1.1 },
  3: { 美容美发: 1.1, 健身运动: 1.15 },
  4: { 旅游景区: 1.2, 酒店民宿: 1.15 },
  5: { 旅游景区: 1.3, 酒店民宿: 1.25, 餐饮美食: 1.1 },
  6: { 休闲娱乐: 1.15, 旅游景区: 1.1 },
  7: { 旅游景区: 1.3, 酒店民宿: 1.2, 休闲娱乐: 1.15 },
  8: { 旅游景区: 1.2, 酒店民宿: 1.15 },
  9: { 教育培训: 1.2, 零售购物: 1.1 },
  10: { 旅游景区: 1.35, 酒店民宿: 1.3, 餐饮美食: 1.15 },
  11: { 零售购物: 1.25, 餐饮美食: 1.1 },
  12: { 零售购物: 1.4, 休闲娱乐: 1.3, 酒店民宿: 1.2, 餐饮美食: 1.15 },
}

export const GENDER_FACTOR = { 不限: 1, 男: 0.97, 女: 1.03 } as const
export const CONSUMPTION_FACTOR = { 不限: 1, 高: 1.22, 中: 1.06, 低: 0.88 } as const
