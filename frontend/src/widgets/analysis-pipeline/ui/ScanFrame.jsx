import './pipeline.css';

/**
 * What is being analysed, under a scan: the footage, or a drawing of the
 * field when the match has none. The scan line and the brackets say "being
 * read"; they mark no player and no result.
 * @param {Object} props
 * @param {string} props.label - The chip at the bottom ("Reading the footage")
 * @param {React.ReactNode} props.children - A <video> or an <svg>
 */
export const ScanFrame = ({ label, children }) => (
  <div className="scan-frame">
    <div className="scan-frame__content">{children}</div>
    <div className="scan-frame__grid" aria-hidden="true" />
    <div className="scan-frame__line" aria-hidden="true" />
    <span className="scan-frame__corner scan-frame__corner--tl" aria-hidden="true" />
    <span className="scan-frame__corner scan-frame__corner--tr" aria-hidden="true" />
    <span className="scan-frame__corner scan-frame__corner--bl" aria-hidden="true" />
    <span className="scan-frame__corner scan-frame__corner--br" aria-hidden="true" />
    {label && <span className="scan-frame__label">{label}</span>}
  </div>
);
