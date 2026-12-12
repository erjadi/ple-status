import { timestamp } from '../site/schema.mjs';

const required = ['verifiedAt', 'now', 'next', 'why', 'evidenceNeeded'];

export function projectDecisionBrief(record, taskIndex, now = Date.now()) {
  if (record === null) return undefined;
  if (!record || Object.getPrototypeOf(record) !== Object.prototype ||
      !required.every(key => Object.hasOwn(record, key)) ||
      Object.keys(record).some(key => key !== 'taskId' && !required.includes(key)) ||
      !timestamp(record.verifiedAt) || Date.parse(record.verifiedAt) > now ||
      required.slice(1).some(key => typeof record[key] !== 'string' || !record[key].trim() ||
        record[key].length > 320 || /[\r\n]/.test(record[key])) ||
      (Object.hasOwn(record, 'taskId') && !taskIndex.tasks.some(task => task.id === record.taskId))) {
    throw new Error('Invalid public decision brief');
  }
  return record;
}
