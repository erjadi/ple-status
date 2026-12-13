import { timestamp } from '../site/schema.mjs';

const required = ['verifiedAt', 'now', 'next', 'why', 'evidenceNeeded'];
const overview = ['justDid', 'context'];
const validText = value => typeof value === 'string' && value.trim() &&
  value.length <= 320 && !/[\r\n]/.test(value);

export function projectDecisionBrief(record, taskIndex, now = Date.now()) {
  if (record === null) return undefined;
  if (!record || Object.getPrototypeOf(record) !== Object.prototype ||
      !required.every(key => Object.hasOwn(record, key)) ||
      Object.keys(record).some(key => !['taskId', 'changes'].includes(key) && !required.includes(key) && !overview.includes(key)) ||
      !timestamp(record.verifiedAt) || Date.parse(record.verifiedAt) > now ||
      required.slice(1).some(key => !validText(record[key])) ||
      (overview.some(key => Object.hasOwn(record, key)) && !overview.every(key => validText(record[key]))) ||
      (Object.hasOwn(record, 'changes') && (!overview.every(key => validText(record[key])) ||
        !Array.isArray(record.changes) || record.changes.length < 1 || record.changes.length > 6 ||
        !record.changes.every(validText))) ||
      (Object.hasOwn(record, 'taskId') && !taskIndex.tasks.some(task => task.id === record.taskId))) {
    throw new Error('Invalid public decision brief');
  }
  return record;
}
