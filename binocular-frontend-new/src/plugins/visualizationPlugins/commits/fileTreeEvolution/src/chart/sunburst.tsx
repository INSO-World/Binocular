import React from 'react';
import * as d3 from 'd3';
import styles from './fileTreeEvolution.module.scss';
import type { FileTreeNode } from '../utilities/fileTree';

interface SunburstProps {
  /** One complete file tree per commit, oldest first. Has at least one entry. */
  fileTreeHistory: FileTreeNode[];
  selectedCommit: number;
  animationDuration?: number;
  /** Color of each contributor by git signature. Changes by contributors without a color are not highlighted. */
  contributorColors: Map<string, string>;
}

interface SunburstState {
  selectedFile?: string;
}

type Variant = 'sunburst' | 'sunrise' | 'sundown';

interface SunburstSettings {
  radius: number;
  margin: number;
  padding: number;
  variant: Variant;
  fullAngle: number;
  msBetweenIterations: number;
  contributionVisibilityDuration: number;
  color: d3.ScaleSequential<string>;
}

/** A file or folder with its position: x0/x1 are the start and end angle, y0/y1 the inner and outer radius. */
type ArcNode = d3.HierarchyRectangularNode<FileTreeNode>;

interface Angles {
  x0: number;
  x1: number;
}

export default class Sunburst extends React.Component<SunburstProps, SunburstState> {
  chartRef!: SVGSVGElement | null;
  svg!: d3.Selection<SVGSVGElement | null, unknown, null, undefined>;
  settings!: SunburstSettings;
  /** Angles of every node after the last update, by full path. The next animation starts there. */
  prevAngleMap!: Map<string | undefined, Angles>;
  prevIteration?: number;

  constructor(props: SunburstProps) {
    super(props);
    this.state = {};
  }

  componentDidMount() {
    this.createChart();
  }

  componentDidUpdate(prevProps: SunburstProps) {
    // Hovering also causes an update, but must not restart the animation.
    if (prevProps.selectedCommit !== this.props.selectedCommit || prevProps.fileTreeHistory !== this.props.fileTreeHistory) {
      this.update(this.props.fileTreeHistory[this.props.selectedCommit], this.props.selectedCommit);
    } else if (prevProps.contributorColors !== this.props.contributorColors) {
      this.updateColors(this.props.selectedCommit);
    }
  }

  createChart() {
    this.prevAngleMap = new Map();
    this.settings = {} as SunburstSettings;
    this.settings.radius = 400;
    this.settings.margin = 1;
    this.settings.padding = 1;

    this.settings.contributionVisibilityDuration = 10;
    this.settings.msBetweenIterations = this.props.animationDuration ?? 500;
    this.settings.variant = 'sunburst' as Variant;

    this.settings.fullAngle = this.settings.variant === 'sunburst' ? 2 * Math.PI : Math.PI;

    const rotation = {
      sunburst: 0,
      sundown: 90,
      sunrise: 270,
    };

    this.svg = d3
      .select(this.chartRef)
      .attr('transform', 'rotate(' + rotation[this.settings.variant] + ') ')
      .attr('viewBox', [
        -this.settings.margin - this.settings.radius,
        -this.settings.margin - this.settings.radius,
        2 * this.settings.radius,
        2 * this.settings.radius,
      ]);

    this.settings.color = d3.scaleSequential(d3.interpolate('#bbb', '#ccc'));

    this.update(this.props.fileTreeHistory[this.props.selectedCommit], this.props.selectedCommit);
  }

  update(data: FileTreeNode, iteration: number) {
    const hierarchy = d3.hierarchy(data, (d) => getChildren(d));
    hierarchy.sum((d) => Math.max(0, d.size ?? 0));

    const root = d3.partition<FileTreeNode>().size([this.settings.fullAngle, this.settings.radius])(hierarchy);

    if (this.prevIteration == null || iteration !== this.prevIteration + 1) {
      this.svg.selectAll('.fileArc').remove();
    }
    this.prevIteration = iteration;

    const cell = this.svg.selectAll<SVGPathElement, ArcNode>('.fileArc').data(root.descendants());

    const allCells = cell.enter().append('path').attr('class', 'fileArc').merge(cell);
    const duration = iteration === 0 ? 0 : this.settings.msBetweenIterations;

    allCells
      .on('mouseover', (_e, d) => {
        this.setState({
          selectedFile: d.data?.fullPath,
        });
      })
      .transition()
      .ease((t) => t)
      .duration(duration)
      .attrTween('d', arcTweenFunction(this.settings.radius, this.settings.padding, this.prevAngleMap))
      .attr('id', (_d, i) => 'fileArc_' + i)
      .attr('fill-opacity', (d) => (d.depth === 0 ? 0 : 1));

    // A transition of its own, so that `updateColors` can replace it without stopping the movement.
    allCells
      .transition('color')
      .ease((t) => t)
      .duration(duration)
      .attr('fill', (d) => this.getColor(d, iteration));

    // this.svg.selectAll(".fileText").remove();

    // let text = this.svg
    //   .selectAll(".fileText")
    //   .data(root.descendants())

    // text = text.enter()
    //   .append("text")
    //   .attr("class", "fileText")
    //   .merge(text)
    //   .attr("x", 5)   //Move the text from the start angle of the arc
    //   .attr("dy", 18) //Move the text down
    //   .append("textPath")
    //   .attr("xlink:href", function(d, i) { return "#fileArc_" + i; })
    //   .text(d => d.x1 - d.x0 > 0.5 ? d.data.name : '')
  }

  /** Applies changed contributor colors immediately, without redrawing the arcs. */
  updateColors(iteration: number) {
    this.svg
      .selectAll<SVGPathElement, ArcNode>('.fileArc')
      .interrupt('color')
      .attr('fill', (d) => this.getColor(d, iteration));
  }

  getColor(d: ArcNode, iteration: number) {
    const baseColor = this.settings.color((d.x1 + d.x0) / 2 / this.settings.fullAngle);
    const contributorColor = this.props.contributorColors.get(d.data.contributor ?? '');
    if (!contributorColor) {
      return baseColor;
    }
    return d3.interpolate(
      contributorColor,
      baseColor,
    )(Math.min(1, (iteration - d.data.changeIteration!) / this.settings.contributionVisibilityDuration));
  }

  render() {
    return (
      <div className={styles.sunburst}>
        <svg
          ref={(svg) => {
            this.chartRef = svg;
          }}></svg>
        <div className={styles.singleLine}>{this.state.selectedFile}</div>
      </div>
    );
  }
}

function arcTweenFunction(radius: number, padding: number, prevAngleMap: Map<string | undefined, Angles>) {
  return function (d: ArcNode) {
    const arc = d3
      .arc<ArcNode>()
      .startAngle((d) => d.x0)
      .endAngle((d) => d.x1)
      .padAngle((d) => Math.min((d.x1 - d.x0) / 2, (2 * padding) / radius))
      .padRadius(radius / 2)
      .innerRadius((d) => d.y0)
      .outerRadius((d) => d.y1 - padding);

    let prev = prevAngleMap.get(d.data.fullPath);
    // If this file/folder has no previous angles, it's newly added to the chart.
    // In this case we need to use its parent's end angle as both start and end angle.
    // By doing so we let the new slice appear from the "end" of its parent.
    if (!prev && !!d.data.parentPaths) {
      for (const parentPath of d.data.parentPaths) {
        const parentAngles = prevAngleMap.get(parentPath);
        if (parentAngles) {
          prev = { x0: parentAngles.x1, x1: parentAngles.x1 };
          break;
        }
      }
    }
    // If it has no parents with existing angles, we let it appear from the "end" of the circle.
    if (!prev) {
      prev = { x0: 2 * Math.PI, x1: 2 * Math.PI };
    }

    const interpolateStartAngle = d3.interpolate(prev.x0, d.x0);
    const interpolateEndAngle = d3.interpolate(prev.x1, d.x1);

    prevAngleMap.set(d.data.fullPath, { x0: d.x0, x1: d.x1 });

    return function (t: number) {
      d.x0 = interpolateStartAngle(t);
      d.x1 = interpolateEndAngle(t);
      return arc(d) as string;
    };
  };
}

function getChildren(data: FileTreeNode) {
  return data?.children ?? [];
}
