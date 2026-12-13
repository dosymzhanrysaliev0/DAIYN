import { writeFile } from "node:fs/promises";
import { kazakhstanChronology, worldChronology } from "./history-source.mjs";

const sources = [
  {
    region: "kazakhstan",
    chronology: kazakhstanChronology,
    title: "ҰТО · Қазақстан тарихы",
    pdf: "https://testcenter.kz/wp-content/uploads/2026/09/100-%D0%94%D0%B0%D1%82%D0%B0_%D2%9A%D0%B0%D0%B7%D0%B0%D2%9B%D1%81%D1%82%D0%B0%D0%BD-%D1%82%D0%B0%D1%80%D0%B8%D1%85%D1%8B_2027.pdf",
    pageEnds: [39, 74, 100],
  },
  {
    region: "world",
    chronology: worldChronology,
    title: "ҰТО · Дүниежүзі тарихы",
    pdf: "https://testcenter.kz/wp-content/uploads/2025/06/%D0%94%D2%AF%D0%BD%D0%B8%D0%B5-%D0%B6%D2%AF%D0%B7%D1%96-%D1%82%D0%B0%D1%80%D0%B8%D1%85%D1%8B.pdf",
    pageEnds: [38, 84, 100],
  },
];

function eventsFrom(source) {
  const lines = source.chronology.split("\n");
  if (lines.length !== 100) throw new Error(`Expected 100 entries for ${source.region}, found ${lines.length}`);
  const usedTitles = new Set();
  return lines.map((line, index) => {
    const [date, start, end, dateKind, title] = line.split("|");
    const year = Number(start);
    const endYear = Number(end);
    const number = index + 1;
    if (!date || !title || !Number.isInteger(year) || !Number.isInteger(endYear) || !year || !endYear || year > endYear
      || !["year", "range", "period", "month", "day"].includes(dateKind) || usedTitles.has(title)) {
      throw new Error(`Invalid chronology entry: ${source.region} #${number}`);
    }
    usedTitles.add(title);
    const page = source.pageEnds.findIndex((last) => number <= last) + 1;
    return {
      id: `ntc-${source.region}-${number}`,
      region: source.region,
      year,
      endYear,
      date,
      dateKind,
      title,
      source: `${source.title} · №${number}`,
      sourceUrl: `${source.pdf}#page=${page}`,
    };
  }).sort((a, b) => a.year - b.year);
}

const events = sources.flatMap(eventsFrom);
await writeFile(new URL("../site/data/history-events.json", import.meta.url), `${JSON.stringify(events, null, 2)}\n`);
console.log(`History events: ${events.length} across ${sources.length} chronologies`);
