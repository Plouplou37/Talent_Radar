import { ArrowLongRightIcon } from '@heroicons/react/20/solid';
import { useEffect, useMemo, useRef } from 'react';
import { RAMP_CSS, densityField, paint } from '../lib/density';
import { BOX, Pitch } from './Pitch';
import './heat-map.css';

// The resolution the density is computed at: the browser scales it up
// smoothly. Same proportions as the playing area (96 x 60).
const PIXELS = { width: 240, height: 150 };

const SIZES = { sm: 380, md: 560, lg: 820 };

// Where the playing area sits in the box, in percent.
const AREA = {
  left: `${(BOX.pad / BOX.width) * 100}%`,
  top: `${(BOX.pad / BOX.height) * 100}%`,
  width: `${((BOX.width - 2 * BOX.pad) / BOX.width) * 100}%`,
  height: `${((BOX.height - 2 * BOX.pad) / BOX.height) * 100}%`,
};

/**
 * Where a player was on the field: the density of a heat-map grid, drawn as
 * smooth blobs over the field of the sport.
 * @param {Object} props
 * @param {string} props.sport - football, basketball, handball or rugby
 * @param {number[][]} props.grid - Rows (across the width) of columns (along the length), 0..1
 * @param {number} props.cols - Columns of the grid (20)
 * @param {number} props.rows - Rows of the grid (12)
 * @param {'sm'|'md'|'lg'|number} props.size - Largest width; the map fills its column below it
 * @param {React.ReactNode} props.label - A title above the field
 * @param {React.ReactNode} props.caption - A line below the legend
 */
export const HeatMap = ({ sport, grid, cols = 20, rows = 12, size, label, caption }) => {
  const heatRef = useRef(null);
  const glowRef = useRef(null);
  const density = useMemo(
    () => densityField(grid, cols, rows, PIXELS.width, PIXELS.height),
    [grid, cols, rows]
  );

  useEffect(() => {
    if (!density) return;
    const image = new ImageData(paint(density, PIXELS.width, PIXELS.height), PIXELS.width);
    [heatRef.current, glowRef.current].forEach(canvas => {
      const context = canvas?.getContext('2d');
      if (context) context.putImageData(image, 0, 0);
    });
  }, [density]);

  const maxWidth = typeof size === 'number' ? size : SIZES[size];

  return (
    <figure className="heat-map" style={maxWidth ? { maxWidth } : undefined}>
      {label && <figcaption className="heat-map__label">{label}</figcaption>}
      <div
        className={`heat-map__field ${density ? '' : 'heat-map__field--empty'}`}
        role="img"
        aria-label={density ? 'Heat map: where the player was on the field' : 'No heat map yet'}
      >
        <Pitch sport={sport} layer="ground" />
        {density && (
          <>
            <canvas
              ref={glowRef}
              className="heat-map__glow"
              width={PIXELS.width}
              height={PIXELS.height}
              style={AREA}
            />
            <canvas
              ref={heatRef}
              className="heat-map__heat"
              width={PIXELS.width}
              height={PIXELS.height}
              style={AREA}
            />
          </>
        )}
        <Pitch sport={sport} layer="lines" />
        {!density && (
          <div className="heat-map__empty">
            <span>No data yet</span>
          </div>
        )}
      </div>
      <div className="heat-map__footer">
        <span className="heat-map__attack">
          Attack
          <ArrowLongRightIcon className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="heat-map__legend">
          Less
          <span className="heat-map__ramp" style={{ background: RAMP_CSS }} aria-hidden="true" />
          More
        </span>
      </div>
      {caption && <p className="heat-map__caption">{caption}</p>}
    </figure>
  );
};
