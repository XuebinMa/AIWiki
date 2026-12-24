// Works out who last changed a file by when it changed. Changes made while the
// AI was working are the AI's, including those by formatters and generators.
import {statSync} from 'node:fs';
import {readLog, record} from './session-log.mjs';

const STARTS = ['replied', 'working'];
const isStart = ({type}) => STARTS.includes(type);

/** Notes that work goes on after a Stop, for example when a background task ends. */
export function resumeTurn(sessionId) {
  const last = readLog(sessionId).findLast((event) => isStart(event) || event.type === 'stopped');
  if (last?.type === 'stopped') record(sessionId, {type: 'working'});
}

/** True if the file last changed outside every turn. False when no turn was seen. */
export function changedBetweenTurns(sessionId, file) {
  const log = readLog(sessionId).filter((event) => isStart(event) || event.type === 'stopped');
  if (!log.some(isStart)) return false;
  // Unlike the modification time, tools cannot set this one to an old date.
  const changedAt = Math.floor(statSync(file).ctimeMs);
  const start = log.findLastIndex((event) => isStart(event) && event.at <= changedAt);
  if (start < 0) return true;
  const later = log.slice(start + 1);
  const next = later.findIndex(isStart);
  const stop = (next < 0 ? later : later.slice(0, next)).at(-1);
  return stop !== undefined && changedAt > stop.at;
}
