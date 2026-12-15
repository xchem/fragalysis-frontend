export const compareTargetAsc = (a, b) => {
  if (a.title.toLowerCase() < b.title.toLowerCase()) {
    return -1;
  }
  if (a.title.toLowerCase() > b.title.toLowerCase()) {
    return 1;
  }
  return 0;
};

export const compareTargetDesc = (a, b) => {
  if (a.title.toLowerCase() > b.title.toLowerCase()) {
    return -1;
  }
  if (a.title.toLowerCase() < b.title.toLowerCase()) {
    return 1;
  }
  return 0;
};

export const getTargetAccessStringDisplayValue = target => {
  return target?.project?.alias || target?.project?.target_access_string || '';
};

export const compareTargetAccessStringAsc = (a, b) => {
  const aAccessString = getTargetAccessStringDisplayValue(a).toLowerCase();
  const bAccessString = getTargetAccessStringDisplayValue(b).toLowerCase();
  if (aAccessString < bAccessString) {
    return -1;
  }
  if (aAccessString > bAccessString) {
    return 1;
  }
  return 0;
};

export const compareTargetAccessStringDesc = (a, b) => {
  const aAccessString = getTargetAccessStringDisplayValue(a).toLowerCase();
  const bAccessString = getTargetAccessStringDisplayValue(b).toLowerCase();
  if (aAccessString > bAccessString) {
    return -1;
  }
  if (aAccessString < bAccessString) {
    return 1;
  }
  return 0;
};

export const compareInitDateAsc = (a, b) => {
  if (a.project.init_date < b.project.init_date) {
    return -1;
  }
  if (a.project.init_date > b.project.init_date) {
    return 1;
  }
  return 0;
};

export const compareInitDateDesc = (a, b) => {
  if (a.project.init_date > b.project.init_date) {
    return -1;
  }
  if (a.project.init_date < b.project.init_date) {
    return 1;
  }
  return 0;
};
