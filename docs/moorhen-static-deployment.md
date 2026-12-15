# Moorhen Backend And Static Deployment Requirements

Moorhen 1.2.0-beta.0 is the default molecular viewer. Its threaded WebAssembly runtime requires the page to be
cross-origin isolated. Frontend JavaScript cannot enable this after the HTML document has loaded, so the backend or
edge proxy serving Fragalysis owns part of the runtime contract.

## Backend And Platform Owner Checklist

1. Add `Cross-Origin-Opener-Policy: same-origin` to every Fragalysis HTML response.
2. Add `Cross-Origin-Embedder-Policy: require-corp` to every Fragalysis HTML response.
3. Apply both headers to redirects and error responses using nginx/ingress `always` behavior or outermost Django
   middleware.
4. Preserve the headers through every CDN, ingress, reverse proxy, and WAF layer.
5. Serve Moorhen `.wasm` files as `application/wasm`.
6. When Moorhen assets are on another origin, return `Access-Control-Allow-Origin` and
   `Cross-Origin-Resource-Policy: cross-origin` from that static origin.
7. Verify the deployed Preview page reports `window.crossOriginIsolated === true` before enabling user traffic.

The frontend contains blob bridges for development deployments where Django and the Webpack asset server use
different origins. Those bridges solve browser worker URL restrictions; they do not remove the top-level
COOP/COEP requirement.

## Generated Assets

`yarn copy:moorhen-assets` replaces `bundles/moorhen` with the complete contents of
`node_modules/moorhen/public` and verifies every relative path, byte count, and SHA-256 digest. The output is
generated and remains ignored through the existing `bundles/` rule.

The local asset base URL is `/bundles/moorhen`. Production must publish `bundles/moorhen` below the same static
root used for the Webpack bundle. A deployment that prefixes frontend static files should preserve the directory
and configure the Moorhen host with that prefixed base URL.

The normal `start`, `build`, `watch`, and `dev` scripts run the copy step. GitHub Actions, Jenkins, and the Docker
build additionally run `yarn verify:moorhen-assets` after the production build.

## Required Response Headers

The top-level Fragalysis HTML response must include both headers below. Adding them only to WASM or JavaScript
responses does not make the page cross-origin isolated.

```text
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

Frontend static responses should also include this header, especially when the development bundle is served from
port 3030 while Django runs on another origin:

```text
Cross-Origin-Resource-Policy: cross-origin
```

The local Express server sets all three headers and serves `.wasm` as `application/wasm`. The backend must supply
the two isolation headers on the application document in both development and deployed stacks. The development compose
file deliberately provides no nginx header fallback, so missing backend configuration remains a visible initialization
failure locally. Ensure each policy header occurs exactly once; duplicate policies can prevent browser cross-origin
isolation. Production infrastructure must preserve the backend's headers or own the equivalent response policy.

For Django, use response middleware at the outer application boundary so error responses are covered too:

```python
class CrossOriginIsolationMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        response["Cross-Origin-Opener-Policy"] = "same-origin"
        response["Cross-Origin-Embedder-Policy"] = "require-corp"
        return response
```

For nginx or an ingress controller, apply the equivalent headers with `always` semantics at the server or ingress
response level. Ensure the active MIME types table contains:

```nginx
application/wasm  wasm;
```

Map the generated directory from the frontend build image, for example from `/frontend/bundles/moorhen`, into the
deployed static URL. Do not serve `node_modules` directly.

Ingress installations differ in whether response-header snippets are permitted. Configure the two isolation
headers through the platform's supported response-header policy and verify them after deployment rather than
assuming an annotation was accepted.

## Response compression on the Tibor development stack

The backend image copies `nginx.conf` into `/etc/nginx/nginx.conf`. Its site configuration
(`django_nginx.conf`) serves `/static/` from `/code` and proxies API requests to Django. In the checked-out
backend configuration, `gzip on` is active but the MIME type list is commented out. The nginx default covers
HTML. On 8 December 2026 the public Tibor route returned uncompressed JavaScript, WASM and score JSON to
clients advertising gzip. Check the effective configuration with `nginx -T` in the serving pod. If the
ingress owns compression, apply the equivalent policy there.

At the compression layer, enable the MIME types used by the static and API locations. For the backend nginx
image, update the existing gzip section in the `http` block, rebuild the image and roll it out to Tibor.
An example configuration is below.

```nginx
gzip on;
gzip_types application/javascript text/javascript application/wasm application/json text/css;
gzip_min_length 1024;
gzip_vary on;
gzip_proxied any;
gzip_comp_level 5;
```

Keep the WASM MIME type, worker COEP and page isolation headers. Preserve API cache controls. If setting a
long freshness lifetime, limit it to content-hashed bundle names. Native Moorhen asset URLs currently have
stable names and need revalidation or a package-versioned URL. The nginx directives are documented in the
[ngx_http_gzip_module reference](https://nginx.org/en/docs/http/ngx_http_gzip_module.html).

After rollout, run real GET requests through the public host. Replace the JavaScript name with the main
bundle linked by the current Preview page. Check a target-data response as well as a static binary.

```sh
origin=https://fragalysis-tibor-default.xchem-dev.diamond.ac.uk
main_bundle=main-cde9476789db5b244eb6.js
for asset in "/static/bundles/$main_bundle" /static/bundles/moorhen/MoorhenAssets/wasm/moorhen64.wasm '/api/assay_data_property/?target=1'; do
  curl -fsS --compressed -H 'Accept-Encoding: gzip' -D - -o /dev/null -w 'wire bytes %{size_download}\n' "$origin$asset"
done
```

Use the actual hash in that command. Expect HTTP 200, `Content-Encoding: gzip`, `Vary: Accept-Encoding`
and the original MIME type. Repeat a GET with `Accept-Encoding: identity` to compare transferred bytes.

## Measured HTTP gzip on Diamond staging and production, 8 December 2026

Only HTML carried `Content-Encoding: gzip` among 56 successful public resource URLs, 28 per host. Each URL
was requested anonymously twice using GET, first with `Accept-Encoding: gzip` and then with
`Accept-Encoding: identity`. “None” below means the gzip request returned no HTTP content encoding.
The table gives the MIME types the server actually returned. These observations cover the sampled routes
and do not establish the configuration for every route or signed-in response.

| Response Content-Type | Sample resources | Staging | Production |
| --- | --- | --- | --- |
| `text/html; charset=utf-8` | React landing page and browsable API page | Gzip | Gzip |
| `application/json` | Targets, observations, poses and Moorhen manifest | None | None |
| `application/javascript` | Main frontend bundle and Coot worker | None | None |
| `application/wasm` | 32-bit and 64-bit Coot binaries | None | None |
| `text/css` | Bootstrap stylesheet from the browsable API | None | None |
| `text/plain` | Bundle licence text | None | None |
| `application/x-pilot` | PDB, MOL, SMILES and CCP4 files from the target media route. The production sample also included SDF. | None | None |
| `application/octet-stream` | Moorhen's CIF dictionary, MTZ reflections, data archive and the browsable API's TrueType font | None | None |
| `image/svg+xml` | SVG glyphs | None | None |
| `image/png` | API grid image and Moorhen logo | None | None |
| `font/woff` | WOFF font | None | None |
| `font/woff2` | WOFF2 font | None | None |
| `application/vnd.ms-fontobject` | EOT font | None | None |
| `image/x-icon` | Moorhen favicon | No successful ICO sample | None |

The `data.tar.gz` files on both hosts already contain gzip data (first bytes `1f 8b`). Each was served
as `application/octet-stream` without an additional HTTP encoding. Both hosts also returned gzipped HTML
404 pages for `/favicon.ico`. The table classifies only successful file responses.

The staging and production 64-bit Coot binaries advertised 19,350,065 and 17,168,329 bytes, respectively,
with identical lengths under both request settings and the raw WASM signature. Production uses the older
asset layout. [Staging Coot binary](https://fragalysis.xchem.diamond.ac.uk/static/bundles/moorhen/MoorhenAssets/wasm/moorhen64.wasm) · [Production Coot binary](https://fragalysis.diamond.ac.uk/static/bundles/moorhen/moorhen64.wasm)

The 25-observation JSON samples were 75,197 bytes on staging (Flavi_NS5_RdRp) and 76,004 bytes on production
(CoV-Mpro) under both request settings. The landing HTML bodies in this run were 699 bytes with gzip and
1,126 with identity on staging, and 519 and 791 bytes on production. Large asset checks used full GET requests
without a Range header, inspected the response headers and read the first 64 body bytes before closing.
[Staging observations](https://fragalysis.xchem.diamond.ac.uk/api/site_observations/?target=19&limit=25&format=json) · [Production observations](https://fragalysis.diamond.ac.uk/api/site_observations/?target=41&limit=25&format=json)

## External Resources

`Cross-Origin-Embedder-Policy: require-corp` blocks cross-origin subresources unless they opt in through CORS or a
compatible Cross-Origin-Resource-Policy. The RDKit script request now uses anonymous CORS. Backend API/media hosts,
fonts, images, and other scripts must remain same-origin or return suitable CORS/CORP headers.
Top-level links and downloads opened as navigations are not embedded resources and do not need CORP.

## Deployment Check

After deploying, verify representative responses:

```bash
curl -I <fragalysis-origin>/viewer/react/preview/target/<target>/tas/<project>
curl -I <static-root>/bundles/moorhen/MoorhenAssets/wasm/CootWorker.js
curl -I <static-root>/bundles/moorhen/MoorhenAssets/wasm/moorhen.wasm
curl -I <static-root>/bundles/moorhen/MoorhenAssets/monomers/a/ALA.cif
```

The document response must contain COOP and COEP. All three asset responses must return HTTP 200, the WASM response
must use `Content-Type: application/wasm`, and the browser console must show `window.crossOriginIsolated === true` on
the Fragalysis page before Moorhen initializes.
