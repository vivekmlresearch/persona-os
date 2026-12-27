const data = `
Mail|Gmail|Atlas launch approval requested by noon|Review sign-off|10
Inbox|Outlook|Two suppliers await replies by Friday|Group replies|5
Calendar|Calendar|Design review starts at 10:30|Reserve 20 minutes for prep|9
Meetings|Meet|Last review left accessibility open|Request keyboard test results|7
News|RSS|Small models gain offline support|Test offline summaries|4
Research|arXiv|Retrieval study lacks a single-agent baseline|Replicate with a control|7
Evidence|Crossref|Preprint has no linked journal version|Mark findings provisional|6
Papers|OpenAlex|Three papers share a dataset|Check sample overlap|5
Files|Drive|Atlas specification revised yesterday|Compare revisions|6
Writing|Docs|Launch memo omits rollback steps|Add recovery checklist|8
Metrics|Sheets|Activation rose from 61% to 68%|Segment by device|6
Slides|Slides|Board deck contains old adoption figures|Refresh slide 4|7
Code|GitHub|Two flaky browser tests|Isolate timing dependencies|7
Repository|GitHub|Release PR blocked by failing CI|Assign reviewer after checks|9
Career|Jobs|Platform role requires distributed tracing|Build a tracing case study|6
Learning|YouTube|Observability workshop available|Schedule a practice session|4
Finance|Ledger|Travel estimate exceeds cap by $80|Compare rail fares|7
Travel|Maps|Station transfer takes 35 minutes|Leave before 08:10|8
Weather|Forecast|Rain expected after 14:00|Move outdoor session indoors|5
Tasks|Tasks|Accessibility audit due today|Protect a focus block|9
Cloud|Cloud Monitoring|Worker queue above target|Inspect consumer capacity|8
Analytics|BigQuery|Mobile drop-off concentrated at login|Review error breakdown|7
Memory|Notebook|Last release stalled on approval|Identify backup reviewer|6
Preferences|Notebook|Mornings reserved for deep work|Batch low priority alerts|4
Security|IAM|One test grant expired|Review access list|9
Quality|Test suite|Offline path lacks coverage|Add regression case|7
Executive|Briefs|Leadership wants launch readiness|Report blockers first|6
Team|Teams|QA requested a build|Share verified build number|6
Chat|Slack|Support needs launch FAQ|Draft response|5
Knowledge|Notion|Portfolio lacks production incident study|Document recovery drill|6
Delivery|Jira|Checkout issue reopened|Reproduce before release|9
Planning|Roadmap|Migration depends on QA|Move cutover after validation|7
Cost|Billing|Idle compute accounts for 18%|Review minimum instances|6
Risk|Register|No fallback owner assigned|Nominate a deputy|8
Support|Helpdesk|Login tickets doubled|Triage authentication errors|8`;
export const agents = data
  .trim()
  .split("\n")
  .map((row, i) => {
    const [name, source, finding, action, rank] = row.split("|");
    return {
      id: i + 1,
      name,
      source,
      finding,
      action,
      rank: +rank,
      version: "1.0",
      instruction:
        "Review " + source + " evidence and recommend one " + name + " action",
      permission: "fixture:read",
      timeout: 2000,
      retries: 1,
      tokens: 0,
      usd: 0,
    };
  });
export const workflows = `
Morning briefing|1 2 3 5 14 20
Meeting preparation|3 4 1 9 6
AI research watch|5 6 7 8
Career intelligence|15 30 14 16
Priority conflict|20 24 3 32
Release readiness|13 14 26 31 34
Board update|11 12 27 22
Travel planner|17 18 19 3
Cloud health|21 33 25
Support triage|35 29 22
Project handoff|28 9 10 32
Literature review|6 8 7 30
Budget review|17 33 11
Access review|25 23 34
Launch retrospective|23 4 31 26 27`
  .trim()
  .split("\n")
  .map((line) => {
    const [name, ids] = line.split("|");
    return { name, ids: ids.split(" ").map(Number) };
  });
