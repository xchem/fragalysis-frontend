
//but this is specific for snapshot so it's not quite universal - at least I think so
export const deepMergeWithPriority = (a, b) => {
  const merge = (a, b) => {
    const keys = Object.keys(b);
    keys.forEach(key => {
      if (a[key] && typeof a[key] === 'object' && b[key] && typeof b[key] === 'object') {
        if (Array.isArray(a[key]) && Array.isArray(b[key])) {
          //   a[key] = [...a[key], ...b[key]];
          a[key] = [...b[key]];
        } else {
          // a[key] = deepMerge(a[key], b[key]);
          if (Object.keys(b[key]).length === 0) {
            a[key] = b[key];
          } else {
            a[key] = merge(a[key], b[key]);
          }
        }
      } else {
        a[key] = b[key];
      }
    });
    return a;
  };

  return merge({ ...a }, b);
};

export const deepClone = obj => {
  return JSON.parse(JSON.stringify(obj));
};

export const deepMergeWithPriorityAndBlackList = (a, b, blackList) => {
  const isWholePathPresentIntoBlackList = (path, blackList) => {
    let partOfBlackList = blackList;
    for (let i = 0; i < path.length; i++) {
      const pathToCheck = path[i];
      if (partOfBlackList[pathToCheck]) {
        partOfBlackList = partOfBlackList[pathToCheck];
        if (i === path.length - 1 && Object.keys(partOfBlackList).length > 0) {
          // console.log(`isWholePathPresentIntoBlackList - path: ${JSON.stringify(path)} - false - not entire path`);
          return false;
        }
      } else {
        // console.log(`isWholePathPresentIntoBlackList - path: ${JSON.stringify(path)} - false`);
        return false;
      }
    }
    // console.log(`isWholePathPresentIntoBlackList - path: ${JSON.stringify(path)} - true`);
    return true;
  };
  const merge = (a, b, path) => {
    const keys = Object.keys(b);

    keys.forEach(key => {
      const currentPath = [...path, key];
      if (!isWholePathPresentIntoBlackList(currentPath, blackList)) {
        if (a[key] && typeof a[key] === 'object' && b[key] && typeof b[key] === 'object') {
          if (
            Array.isArray(a[key]) &&
            Array.isArray(b[key]) &&
            !isWholePathPresentIntoBlackList(currentPath, blackList)
          ) {
            a[key] = [...b[key]];
          } else {
            if (Object.keys(b[key]).length === 0 && !isWholePathPresentIntoBlackList(currentPath, blackList)) {
              a[key] = b[key];
            } else {
              a[key] = merge(a[key], b[key], currentPath);
            }
          }
        } else {
          if (!isWholePathPresentIntoBlackList(currentPath, blackList)) {
            a[key] = b[key];
          }
        }
      }
    });

    // currentPath.pop();
    return a;
  };

  return merge({ ...a }, b, []);
};
