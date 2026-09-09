/**
 * News vs opinion / commentary filter.
 */

const OPINION_TITLE = [
  /\bopinion\b/i,
  /\bcommentary\b/i,
  /\beditorial\b/i,
  /\bcolumn\b:?/i,
  /\bperspective\b/i,
  /\bviewpoint\b/i,
  /\bour view\b/i,
  /\banalysis\b/i,
  /\bhere'?s why\b/i,
  /\bwhy i (think|believe)\b/i,
  /\bi think\b/i,
  /\bhot take\b/i,
  /\bmy view\b/i,
  /\bguest essay\b/i,
  /\bop-?ed\b/i,
  /\breview:\b/i,
];

const OPINION_BODY = [
  /\bi (believe|think|argue|feel)\b/i,
  /\bin my (view|opinion)\b/i,
  /\bwe should\b.*\bmust\b/i,
  /\bthis (column|essay)\b/i,
  /\byou.?re reading\b.*\bcolumn\b/i,
];

export type OpinionAssessment = {
  isOpinion: boolean;
  signals: string[];
  /** If opinion wrapper but an underlying event may exist. */
  mayHaveUnderlyingEvent: boolean;
};

export function assessOpinionSource(input: {
  title: string;
  description?: string;
  url?: string;
}): OpinionAssessment {
  const title = input.title || "";
  const desc = input.description || "";
  const url = input.url || "";
  const signals: string[] = [];

  for (const re of OPINION_TITLE) {
    if (re.test(title) || re.test(url)) signals.push(`title:${re.source.slice(0, 24)}`);
  }
  for (const re of OPINION_BODY) {
    if (re.test(desc)) signals.push(`body:${re.source.slice(0, 24)}`);
  }
  if (/\/opinion\//i.test(url) || /\/columnists?\//i.test(url) || /\/editorial\//i.test(url)) {
    signals.push("url_path_opinion");
  }
  // Magazine essay framing
  if (/\b(will backfire|argument for|shadowy powers|neocolonialism)\b/i.test(title)) {
    signals.push("essay_framing");
  }

  const isOpinion = signals.length >= 1;
  const mayHaveUnderlyingEvent =
    isOpinion &&
    /\b(announc|vote|pass|sign|fire|hire|kill|arrest|charge|launch|cut|strike|elect)\w*/i.test(
      `${title} ${desc}`,
    );

  return { isOpinion, signals, mayHaveUnderlyingEvent };
}
