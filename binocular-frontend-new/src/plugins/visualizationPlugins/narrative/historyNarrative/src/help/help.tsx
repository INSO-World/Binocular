export const Help = () => (
  <>
    <h2>History Narrative Help</h2>

    <h3>Data</h3>
    <p>
      The History Narrative tells the story of a project in the selected time frame. It combines three data sources: commits and merges from
      version control, opened and closed issues from the issue tracker, and succeeded and failed builds from continuous integration. Events
      that belong together are linked, for example a commit with the issue it mentions and the builds it triggered.
    </p>
    <p>
      The history is cut into consecutive segments. Every segment has a short summary that is written from the number of events in it. A
      segment without events is kept, so that quiet periods stay visible.
    </p>
    <p>
      The bars of all segments share one scale, so that segments can be compared. The scale grows with the square root of the number of
      events, so that a few commits or issues stay visible next to hundreds of builds.
    </p>

    <h3>Details</h3>
    <p>
      Click a segment to see all of its events beside the timeline, click it again to close them. Every event lists the commits, issues and
      builds it is related to. Clicking a related entity jumps to the segment that tells about it and highlights its events; segments
      elsewhere on the timeline that also tell about it are outlined. Related entities outside the selected time frame or hidden by a filter
      cannot be followed.
    </p>

    <h3>Filters</h3>
    <p>
      Click an event type in the legend to hide or show its events. The Modules list shows only the events touching the chosen modules;
      without a choice nothing is filtered. Whose events are shown is chosen in the Authors tab, for all visualizations at once. Commits and
      merges belong to the chosen developers, issues and builds to the accounts assigned to them there; events of other accounts and closed
      issues, whose closer is unknown, are hidden while authors are filtered. The bars, key figures, top module and most active persons
      follow the filters, while the summary always describes the whole segment. Reset filters shows all event types and modules again.
    </p>

    <h3>Parameters</h3>
    <div>
      <ul className={'list-disc ml-5'}>
        <li>
          <span className={'font-bold'}>Segment by:</span> The length of a segment, either a month (default) or a week. Weeks start on
          Monday.
        </li>
      </ul>
    </div>
  </>
);
