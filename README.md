# nicolehernandez.co

The official site of Nicole Hernandez, a singer-songwriter based in San Diego.

Static site, no build step. Open `index.html` or serve the folder:

```
python3 -m http.server 8433
```

## Pages
- `index.html`: landing (night sea, the light reveals the photo)
- `layers.html`: the debut album *Layers*
- `videos.html`: music videos on a vintage TV
- `about.html`: bio and film photos
- `press.html`: press and shows
- `casita-de-te.html`: Casita de Té pop-up (Jan 16). Postcard ticket checkout that hands off to NEXUS.
  Set `CHECKOUT_URL` and `SEATS_SOLD` in the `CASITA` block at the bottom of the file.
- `contact.html`: inquiries to Destined Echo (management)

Shared styles and behaviour live in `assets/site.css` and `assets/site.js`.

## Inquiry form
`contact.html` sends through [Web3Forms](https://web3forms.com). Paste the access key
created with Destined Echo's email into `WEB3FORMS_KEY` near the bottom of the file.

