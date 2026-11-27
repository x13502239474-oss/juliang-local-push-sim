import { useMemo, useState } from 'react'
import { Search, Store, Plus, MapPin, Star, TrendingUp } from 'lucide-react'
import type { Merchant } from '@/types'
import { INDUSTRIES } from '@/types'
import { MERCHANTS } from '@/data/merchants'
import { useUiStore } from '@/store/useUiStore'
import { useSimStore } from '@/store/useSimStore'
import { Panel, Modal, EmptyState, StatusTag } from '@/components/ui'
import { fmtCompact, fmtMoney } from '@/utils/format'

export default function Merchants() {
  const navigate = useUiStore((s) => s.navigate)
  const setPresetMerchant = useUiStore((s) => s.setPresetMerchant)
  const showToast = useUiStore((s) => s.showToast)
  const campaigns = useSimStore((s) => s.campaigns)
  const [search, setSearch] = useState('')
  const [industry, setIndustry] = useState('all')
  const [city, setCity] = useState('all')
  const [detail, setDetail] = useState<Merchant | null>(null)

  const cities = Array.from(new Set(MERCHANTS.map((m) => m.city))).sort()

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return MERCHANTS.filter((m) => industry === 'all' || m.industry === industry)
      .filter((m) => city === 'all' || m.city === city)
      .filter((m) => !q || m.name.toLowerCase().includes(q) || m.products.some((p) => p.name.toLowerCase().includes(q)))
  }, [search, industry, city])

  const createFor = (m: Merchant) => {
    setPresetMerchant(m.id)
    navigate('create')
    showToast(`已为「${m.name}」预填创建信息`, 'info')
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[19px] font-semibold text-ink-900">商家库</h1>
          <p className="text-[12px] text-ink-500 mt-0.5">全国虚拟商家资源 · 共 {MERCHANTS.length} 家 · 可为不同商家创建独立投放计划</p>
        </div>
        <button className="btn-primary" onClick={() => navigate('create')}><Plus size={15} />创建推广计划</button>
      </div>

      <Panel bodyClass="p-0">
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-line flex-wrap">
          <div className="relative">
            <Search size={14} className="absolute left-2.5 top-2 text-ink-400" />
            <input className="field w-[240px] pl-8" placeholder="搜索商家名称 / 商品" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <select className="field w-[130px]" value={industry} onChange={(e) => setIndustry(e.target.value)}>
            <option value="all">全部行业</option>
            {INDUSTRIES.map((i) => <option key={i}>{i}</option>)}
          </select>
          <select className="field w-[130px]" value={city} onChange={(e) => setCity(e.target.value)}>
            <option value="all">全部城市</option>
            {cities.map((c) => <option key={c}>{c}</option>)}
          </select>
          <span className="ml-auto text-[12px] text-ink-500">筛选结果 <span className="num text-brand-500">{rows.length}</span> 家</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1080px]">
            <thead><tr>
              <th className="th">商家名称</th><th className="th">行业</th><th className="th">所在地区</th>
              <th className="th">主营产品</th><th className="th text-right">产品价格</th>
              <th className="th text-right">利润率</th><th className="th text-right">门店评分</th>
              <th className="th text-right">历史转化率</th><th className="th text-right">竞争力</th>
              <th className="th text-right">关联计划</th><th className="th text-right">操作</th>
            </tr></thead>
            <tbody>
              {rows.map((m) => {
                const related = campaigns.filter((c) => c.merchantId === m.id && c.status !== 'deleted').length
                return (
                  <tr key={m.id} className="hover:bg-[#f9fafb]">
                    <td className="cell font-medium text-ink-900 max-w-[210px] truncate">
                      <button className="hover:text-brand-500" onClick={() => setDetail(m)}>{m.name}</button>
                    </td>
                    <td className="cell">{m.industry}</td>
                    <td className="cell max-w-[150px] truncate">{m.city} · {m.district}</td>
                    <td className="cell max-w-[180px] truncate" title={m.products.map((p) => p.name).join('、')}>{m.products.map((p) => p.name).join('、')}</td>
                    <td className="cell text-right num">¥{m.products[0].price}</td>
                    <td className="cell text-right num text-[#00a870]">{(m.profitMargin * 100).toFixed(1)}%</td>
                    <td className="cell text-right num">★ {m.storeRating}</td>
                    <td className="cell text-right num">{(m.historicalCvr * 100).toFixed(1)}%</td>
                    <td className="cell text-right num">{m.competitiveness.toFixed(2)}</td>
                    <td className="cell text-right num">{related}</td>
                    <td className="cell text-right">
                      <div className="flex justify-end gap-1">
                        <button className="btn-text h-6 px-1.5 text-[11px]" onClick={() => setDetail(m)}>详情</button>
                        <button className="btn-text h-6 px-1.5 text-[11px]" onClick={() => createFor(m)}>投放</button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {!rows.length && <EmptyState text="没有符合条件的商家" />}
        </div>
      </Panel>

      <Modal
        open={!!detail}
        title="商家详情"
        onClose={() => setDetail(null)}
        width={620}
        footer={<>
          <button className="btn-default" onClick={() => setDetail(null)}>关闭</button>
          <button className="btn-primary" onClick={() => detail && createFor(detail)}><Plus size={14} />为此商家创建计划</button>
        </>}
      >
        {detail && (
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded bg-brand-50 text-brand-500 flex items-center justify-center"><Store size={20} /></div>
              <div>
                <div className="text-[16px] font-semibold text-ink-900">{detail.name}</div>
                <div className="text-[12px] text-ink-500 mt-1 flex items-center gap-3">
                  <span className="flex items-center gap-1"><MapPin size={12} />{detail.province} {detail.city} {detail.district}</span>
                  <span className="flex items-center gap-1"><Star size={12} className="text-[#ffb400]" />{detail.storeRating}</span>
                  <StatusTag status="active" />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-3">
              <div className="bg-[#f7f8fa] rounded p-3"><div className="text-[11px] text-ink-500">所属行业</div><div className="text-[14px] font-medium mt-1">{detail.industry}</div></div>
              <div className="bg-[#f7f8fa] rounded p-3"><div className="text-[11px] text-ink-500">利润率</div><div className="text-[14px] font-medium mt-1 num text-[#00a870]">{(detail.profitMargin * 100).toFixed(1)}%</div></div>
              <div className="bg-[#f7f8fa] rounded p-3"><div className="text-[11px] text-ink-500">历史转化率</div><div className="text-[14px] font-medium mt-1 num">{(detail.historicalCvr * 100).toFixed(1)}%</div></div>
              <div className="bg-[#f7f8fa] rounded p-3"><div className="text-[11px] text-ink-500">市场竞争力</div><div className="text-[14px] font-medium mt-1 num">{detail.competitiveness.toFixed(2)}</div></div>
            </div>

            <div>
              <div className="text-[13px] font-semibold text-ink-900 mb-2">推广商品 / 套餐</div>
              <table className="w-full text-[12px]">
                <thead><tr><th className="th">商品名称</th><th className="th text-right">售价</th><th className="th text-right">成本</th><th className="th text-right">毛利</th></tr></thead>
                <tbody>{detail.products.map((p) => (
                  <tr key={p.id}>
                    <td className="cell">{p.name}</td>
                    <td className="cell text-right num">{fmtMoney(p.price)}</td>
                    <td className="cell text-right num">{fmtMoney(p.cost)}</td>
                    <td className="cell text-right num text-[#00a870]">{fmtMoney(p.price - p.cost)}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>

            <div className="p-3 rounded bg-[#f2f7ff] text-[12px] text-ink-700 leading-6 flex items-start gap-2">
              <TrendingUp size={15} className="text-brand-500 shrink-0 mt-0.5" />
              该商家的评分、历史转化率与竞争力会直接进入竞价质量分与转化漏斗计算。商家预算上限约 {fmtCompact(detail.merchantBudget)}，商品毛利率与客单价共同决定成交分成与实际利润。
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
