export function missingPage(base: string) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Page not found · Flash Arcade</title>
  <link rel="icon" href="${base}favicon.svg" type="image/svg+xml">
  <style>
    body { margin: 0; background: #5b0a8f; color: white; font: 14px Verdana, Tahoma, sans-serif; }
    main { margin: 12vh auto 0; text-align: center; }
    img { width: 118px; display: block; margin: 0 auto 20px; }
    b { display: inline-block; width: 61px; color: #acff4c; background: #0f1622;
      font: bold 52px/61px "Courier New", monospace; border: 2px solid; border-color: white #a79bbd #a79bbd #e9e4ff; }
    b + b { margin-left: 3px; }
    b:nth-child(2) { transform: translateY(6px) rotate(-8deg); }
    h1 { margin: 24px 0; font-size: 18px; }
    a { padding: 6px; font-weight: bold; color: #fff4c1; }
    a:focus-visible { outline: 2px dotted white; }
    a::before { content: '← '; color: #a4fc4f; }
  </style>
</head>
<body>
  <main>
    <img src="${base}logo.svg" alt="Flash Arcade">
    <div aria-hidden="true"><b>4</b><b>0</b><b>4</b></div>
    <h1>Page not found</h1>
    <a href="${base}">Back to all games</a>
  </main>
</body>
</html>`;
}
