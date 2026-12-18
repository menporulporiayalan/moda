<p align="center"><img src="assets/moda.svg" width="104" alt="móda logo"></p>

# móda

A personal digital wardrobe for phones and desktops. Catalogue clothes from a photo or shopping link, try combinations, and plan what to wear for each event in your day.

![Wardrobe design preview with four dresses](wardrobe.png)

## Try the demo

Download [preview.html](preview.html) and open it in a modern browser. The demo includes 18 sample pieces. Choose **Outfits → Refresh** to see a new combination, then swap individual pieces, save the look or assign it to an event.

- **Wardrobe** separates items photographed on a plain background. Review the proposed crops and categories before saving.
- **Calendar** supports multiple outfits per day. Compare changes between events and build a packing list.
- **Reports** show planned outfits, logged wears and monthly wardrobe use.

## Shopping links

The standalone demo accepts links and manual details. To try automatic imports, run the local server with Python 3.10 or newer. No third-party packages are needed.

```sh
python3 server.py
```

Open [the local app](http://127.0.0.1:8765/) and choose **Wardrobe → Add from link**. The server requests public product metadata and photos from supported retailers including AJIO, Amazon, Myntra and Flipkart. Results depend on what the store exposes. Live retailer compatibility is unverified. Check the details before saving.

## Development

Edit `drape.html` and the files in `assets/`, then rebuild the portable demo and run the importer tests.

```sh
python3 build.py
python3 -m unittest -v
```

## Prototype status

Login and weather are simulated. Use sample credentials only. Saved data stays in browser storage and is separate for the standalone file and local server. There is no account isolation or cloud sync. The local server is intended for personal testing. The fashion imagery is AI-generated.
