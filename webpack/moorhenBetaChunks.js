// Moorhen's prebuilt ESM runtime computes both halves of a relative chunk URL.
// Give the outer Webpack compilation a statically discoverable directory and
// suffix so it emits these two same-version chunks under Django's bundle base.
module.exports = function(source) {
  const request = 'import(a.p+a.u(e))';
  if (!source.includes(request)) throw new Error('Unexpected Moorhen beta chunk loader');
  return source.replace(request, 'import("./"+e+".moorhen-react-lib.js")');
};
