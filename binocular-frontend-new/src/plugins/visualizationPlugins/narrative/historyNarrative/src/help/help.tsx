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
