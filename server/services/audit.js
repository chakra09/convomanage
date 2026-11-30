const { AuditLog } = require('../models');
module.exports = (actor, action, target, details = '') =>
  AuditLog.create({ actor: actor._id, actorName: actor.name, action, target: String(target), details }).catch(() => {});
