
const resources=new Map();
function onRemove(root,cleanup){if(!resources.has(root))resources.set(root,[]);resources.get(root).push(cleanup);}
export function cleanupDetached() {
  for (const [root, cleanups] of resources) {
    if (root.isConnected) continue;
    resources.delete(root);
    for (const cleanup of cleanups) {
      try { cleanup(); } catch (error) { console.error("Resource cleanup failed", error); }
    }
  }
}

export { onRemove };
