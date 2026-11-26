export interface CityNode {
  name: string
  districts: string[]
}

export interface ProvinceNode {
  name: string
  cities: CityNode[]
}

const city = (name: string, districts: string[]): CityNode => ({ name, districts })

/** 精简但覆盖主流投放市场的全国行政区域数据 */
export const REGIONS: ProvinceNode[] = [
  { name: '北京市', cities: [city('北京市', ['东城区', '西城区', '朝阳区', '海淀区', '丰台区', '通州区', '昌平区', '大兴区'])] },
  { name: '上海市', cities: [city('上海市', ['黄浦区', '徐汇区', '长宁区', '静安区', '浦东新区', '闵行区', '杨浦区', '虹口区'])] },
  { name: '天津市', cities: [city('天津市', ['和平区', '河西区', '南开区', '滨海新区', '武清区'])] },
  { name: '重庆市', cities: [city('重庆市', ['渝中区', '江北区', '沙坪坝区', '九龙坡区', '南岸区', '渝北区'])] },
  {
    name: '广东省', cities: [
      city('广州市', ['天河区', '越秀区', '海珠区', '白云区', '番禺区', '黄埔区']),
      city('深圳市', ['南山区', '福田区', '罗湖区', '宝安区', '龙岗区', '龙华区']),
      city('东莞市', ['莞城区', '南城区', '长安镇', '虎门镇']),
      city('佛山市', ['禅城区', '南海区', '顺德区']),
      city('珠海市', ['香洲区', '斗门区', '金湾区']),
      city('中山市', ['石岐区', '东区', '火炬开发区']),
    ],
  },
  {
    name: '浙江省', cities: [
      city('杭州市', ['西湖区', '拱墅区', '上城区', '滨江区', '余杭区', '萧山区']),
      city('宁波市', ['海曙区', '江北区', '鄞州区', '北仑区']),
      city('温州市', ['鹿城区', '瓯海区', '龙湾区']),
      city('嘉兴市', ['南湖区', '秀洲区']),
    ],
  },
  {
    name: '江苏省', cities: [
      city('南京市', ['玄武区', '鼓楼区', '建邺区', '江宁区', '秦淮区']),
      city('苏州市', ['姑苏区', '工业园区', '吴中区', '昆山市']),
      city('无锡市', ['梁溪区', '滨湖区', '新吴区']),
      city('常州市', ['天宁区', '钟楼区', '武进区']),
    ],
  },
  {
    name: '四川省', cities: [
      city('成都市', ['锦江区', '武侯区', '高新区', '青羊区', '金牛区', '天府新区']),
      city('绵阳市', ['涪城区', '游仙区']),
      city('宜宾市', ['翠屏区', '叙州区']),
    ],
  },
  {
    name: '湖北省', cities: [
      city('武汉市', ['江汉区', '武昌区', '洪山区', '江岸区', '硚口区']),
      city('宜昌市', ['西陵区', '伍家岗区']),
    ],
  },
  {
    name: '湖南省', cities: [
      city('长沙市', ['岳麓区', '芙蓉区', '天心区', '雨花区', '开福区']),
      city('株洲市', ['天元区', '荷塘区']),
    ],
  },
  {
    name: '山东省', cities: [
      city('济南市', ['历下区', '市中区', '天桥区', '高新区']),
      city('青岛市', ['市南区', '市北区', '崂山区', '黄岛区']),
      city('烟台市', ['芝罘区', '莱山区']),
    ],
  },
  {
    name: '河南省', cities: [
      city('郑州市', ['金水区', '二七区', '中原区', '郑东新区']),
      city('洛阳市', ['涧西区', '西工区', '洛龙区']),
    ],
  },
  {
    name: '福建省', cities: [
      city('福州市', ['鼓楼区', '台江区', '仓山区']),
      city('厦门市', ['思明区', '湖里区', '集美区']),
      city('泉州市', ['鲤城区', '丰泽区']),
    ],
  },
  {
    name: '陕西省', cities: [
      city('西安市', ['雁塔区', '碑林区', '莲湖区', '高新区', '曲江新区']),
      city('咸阳市', ['秦都区', '渭城区']),
    ],
  },
  {
    name: '安徽省', cities: [
      city('合肥市', ['蜀山区', '庐阳区', '包河区', '高新区']),
      city('芜湖市', ['镜湖区', '弋江区']),
    ],
  },
  {
    name: '江西省', cities: [city('南昌市', ['东湖区', '西湖区', '红谷滩区']), city('赣州市', ['章贡区', '南康区'])] },
  { name: '河北省', cities: [city('石家庄市', ['长安区', '桥西区', '裕华区']), city('保定市', ['竞秀区', '莲池区'])] },
  { name: '辽宁省', cities: [city('沈阳市', ['和平区', '沈河区', '铁西区']), city('大连市', ['中山区', '沙河口区', '甘井子区'])] },
  { name: '吉林省', cities: [city('长春市', ['朝阳区', '南关区', '宽城区'])] },
  { name: '黑龙江省', cities: [city('哈尔滨市', ['南岗区', '道里区', '香坊区'])] },
  { name: '山西省', cities: [city('太原市', ['小店区', '迎泽区', '杏花岭区'])] },
  { name: '贵州省', cities: [city('贵阳市', ['南明区', '云岩区', '观山湖区']), city('遵义市', ['红花岗区', '汇川区'])] },
  { name: '云南省', cities: [city('昆明市', ['五华区', '盘龙区', '官渡区']), city('大理州', ['大理市', '洱源县'])] },
  { name: '广西壮族自治区', cities: [city('南宁市', ['青秀区', '西乡塘区', '江南区']), city('桂林市', ['秀峰区', '象山区', '阳朔县'])] },
  { name: '海南省', cities: [city('海口市', ['龙华区', '美兰区', '琼山区']), city('三亚市', ['吉阳区', '天涯区', '海棠区'])] },
  { name: '甘肃省', cities: [city('兰州市', ['城关区', '七里河区', '安宁区'])] },
  { name: '青海省', cities: [city('西宁市', ['城中区', '城西区', '海湖新区'])] },
  { name: '宁夏回族自治区', cities: [city('银川市', ['兴庆区', '金凤区', '西夏区'])] },
  { name: '新疆维吾尔自治区', cities: [city('乌鲁木齐市', ['天山区', '沙依巴克区', '新市区'])] },
  { name: '内蒙古自治区', cities: [city('呼和浩特市', ['赛罕区', '回民区', '玉泉区']), city('包头市', ['昆都仑区', '青山区'])] },
  { name: '西藏自治区', cities: [city('拉萨市', ['城关区', '堆龙德庆区'])] },
  { name: '中国香港', cities: [city('香港岛', ['中西区', '湾仔区', '东区'])] },
  { name: '中国澳门', cities: [city('澳门半岛', ['花地玛堂区', '圣安多尼堂区'])] },
  { name: '中国台湾', cities: [city('台北市', ['中正区', '大安区', '信义区']), city('高雄市', ['苓雅区', '三民区'])] },
]

export const ALL_PROVINCES = REGIONS.map((p) => p.name)

export function getCities(province: string): string[] {
  return REGIONS.find((p) => p.name === province)?.cities.map((c) => c.name) ?? []
}

export function getDistricts(province: string, cityName: string): string[] {
  return REGIONS.find((p) => p.name === province)?.cities.find((c) => c.name === cityName)?.districts ?? []
}

export function findRegionPath(province: string, cityName: string, district: string): string {
  return [province, cityName, district].filter(Boolean).join(' / ')
}

export function isDistrictValid(province: string, cityName: string, district: string): boolean {
  return getDistricts(province, cityName).includes(district)
}
