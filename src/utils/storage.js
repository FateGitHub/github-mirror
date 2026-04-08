export function getSyncData(keys) {
  return new Promise((resolve) => {
    chrome.storage.sync.get(keys, resolve);
  });
}

export function setSyncData(data) {
  return new Promise((resolve) => {
    chrome.storage.sync.set(data, resolve);
  });
}

export function getLocalData(keys) {
  return new Promise((resolve) => {
    chrome.storage.local.get(keys, resolve);
  });
}

export function setLocalData(data) {
  return new Promise((resolve) => {
    chrome.storage.local.set(data, resolve);
  });
}

export async function patchLocalData(key, partial) {
  const currentData = await getLocalData([key]);
  const previousValue = currentData[key] || {};

  await setLocalData({
    [key]: {
      ...previousValue,
      ...partial
    }
  });
}
