import Icon from '../components/Icon.jsx';
import PackArt from './PackArt.jsx';
import { QualitySymbol } from './PackSymbol.jsx';
import QualityCardPreview from './QualityCardPreview.jsx';
import { recordedCards } from './recorded-cards.js';
import { PACK_TYPES, QUALITY_FIELDS, QUALITY_SHORT_NAMES, groupCycles } from './demo.js';

const PREVIEW_QUALITIES = new Set(QUALITY_FIELDS.slice(2).map(([key]) => key));

export default function PackAnalysis({ records, catalog = [], cycles: suppliedCycles, dateFrom, dateTo, onDetails, onSeriesContextMenu }) {
  const cycles = (suppliedCycles || groupCycles(records))
    .filter(cycle => (!dateFrom || cycle.date >= dateFrom) && (!dateTo || cycle.date.slice(0, 10) <= dateTo))
    .sort((a, b) => Number(a.closed) - Number(b.closed) || b.date.localeCompare(a.date));
  return <><div className="pack-section-heading"><h2>传说出货区间 <span>{cycles.length} 段</span></h2><span>按系列与卡包类型独立合并</span></div>
    <div className="pack-analysis-scroll" tabIndex={0} role="region" aria-label="传说合并区间，可左右滚动">
      <table className="pack-ledger pack-cycle-table">
        <colgroup><col style={{ width: '18%' }} /><col style={{ width: '5%' }} /><col style={{ width: '5%' }} />{QUALITY_FIELDS.map(([key]) => <col key={key} style={{ width: '5%' }} />)}<col style={{ width: '7%' }} /><col style={{ width: '13%' }} /><col style={{ width: '7%' }} /></colgroup>
        <thead><tr>
          <th>扩展包 / 类型</th><th>累计包数</th><th>总卡数</th>
          {QUALITY_FIELDS.map(([key, label]) => <th key={key} title={label}><span className="pack-quality-heading"><QualitySymbol quality={key} />{QUALITY_SHORT_NAMES[key]}</span></th>)}
          <th>合并状态</th><th>最后开包时间</th><th />
        </tr></thead>
        <tbody>{cycles.map(cycle => {
          // Linked records are the source of card identities. Legacy totals may have no links.
          const cardsByQuality = Object.create(null);
          for (const record of cycle.records) {
            for (const entry of recordedCards(record, catalog)) {
              if (PREVIEW_QUALITIES.has(entry.qualityKey)) (cardsByQuality[entry.qualityKey] ??= []).push(entry);
            }
          }
          return <tr key={cycle.id} onContextMenu={event => onSeriesContextMenu?.(event, cycle)}>
            <td><div className="pack-set-identity"><PackArt set={cycle.set} type={cycle.type} assetName={cycle.records[0]?.artName} /><span><strong>{cycle.set}</strong><small className="pack-cell-note">{PACK_TYPES[cycle.type]}</small></span></div></td>
            <td><b>{cycle.count}</b></td><td>{cycle.count * 5}</td>
            {QUALITY_FIELDS.map(([key, label]) => {
              const count = cycle.qualities[key] || 0;
              const cards = cardsByQuality[key];
              return <td key={key} className={`quality-${key} ${count ? 'has-cards' : 'zero-cards'}`}>
                {count && PREVIEW_QUALITIES.has(key) && cards?.length
                  ? <QualityCardPreview label={label} count={count} cards={cards} />
                  : count || '–'}
              </td>;
            })}
            <td><span className={`cycle-state ${cycle.closed ? 'closed' : 'open'}`}>{cycle.closed ? '已结束' : '合并中'}</span></td>
            <td className="pack-time-cell">{cycle.date.replace('T', ' ')}</td>
            <td>{cycle.records.length ? <button className="pack-link" onClick={() => onDetails(cycle)}>区间明细 <Icon name="right" /></button> : null}</td>
          </tr>;
        })}</tbody>
      </table>
      {!cycles.length ? <div className="pack-empty"><h3>当前范围暂无合并区间</h3><p>请选择其他扩展包或卡包类型。</p></div> : null}
    </div>
    <p className="pack-footnote">选择扩展包后查看该系列；未选择时查看全部。各卡包类型分别累计。新记录可追溯区间明细；旧合并区间保留原统计，逐次历史在开包记录中独立保留。旧历史修改的差额计入总览，不重写旧合并区间。</p>
  </>;
}

