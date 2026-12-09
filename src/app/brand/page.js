import CompanyPage from "@/components/site-page/CompanyPage";
import CopyHex from "@/components/company/CopyHex";
import { BRAND_COLORS, BRAND_FONTS, BRAND_LOGOS } from "@/lib/company/company-view";
import styles from "@/components/site-page/site-page.module.css";

export const metadata = {
  title: "Brand | SEFGH",
  description: "SEFGH's logos, colours and type, and how to use them.",
  alternates: { canonical: "https://sefgh.org/brand" },
};

// COMPANY-001 (owner's pick C1; "Remove what isn't real"). The old page
// described the old look (blue and slate, gradients, Inter), listed GitHub's
// and Hugging Face's logos among SEFGH's, asked for links to sefgh.com, and
// gave brand@sefgh.com (R-275). It now shows the Commit design the site
// uses, with the same colour values as the landing page's tokens.
export default function BrandPage() {
  return (
    <CompanyPage title="Brand">
      <p>Logos, colours and type for writing about SEFGH. Please keep clear space around the logo and don&apos;t alter, rotate or distort it.</p>
      <section>
        <h2>Logos</h2>
        <div className={styles.tiles}>
          {BRAND_LOGOS.map((logo) => (
            <a key={logo.file} href={logo.file} download className={styles.tile}>
              {/* eslint-disable-next-line @next/next/no-img-element -- small static SVGs, shown at their own size */}
              <img src={logo.file} alt="" width={logo.width} height={logo.height} style={{ height: 56, width: "auto", alignSelf: "flex-start", background: logo.dark ? "transparent" : "#e6edf3", borderRadius: 8, padding: logo.dark ? 0 : 6 }} />
              <b>{logo.name}</b>
              <span>{logo.desc} · Download SVG</span>
            </a>
          ))}
        </div>
      </section>
      <section>
        <h2>Colours</h2>
        <p>The site is dark, with green for actions and blue for links.</p>
        <table>
          <thead>
            <tr>
              <th scope="col">Colour</th>
              <th scope="col">Hex</th>
              <th scope="col">Use</th>
            </tr>
          </thead>
          <tbody>
            {BRAND_COLORS.map((c) => (
              <tr key={c.hex + c.name}>
                <td>
                  <span aria-hidden="true" style={{ display: "inline-block", width: 14, height: 14, marginRight: 8, verticalAlign: "-2px", borderRadius: 4, border: "1px solid #30363d", background: c.hex }} />
                  {c.name}
                </td>
                <td>
                  <code>{c.hex}</code> <CopyHex hex={c.hex} name={c.name} />
                </td>
                <td>{c.use}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section>
        <h2>Type</h2>
        <ul>
          {BRAND_FONTS.map((f) => (
            <li key={f.name}>
              <strong>{f.name}</strong>: {f.use}
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2>Usage guidelines</h2>
        <h3>Do</h3>
        <ul>
          <li>Use the logo with adequate clear space</li>
          <li>Maintain the original aspect ratio</li>
          <li>Use approved colors from our palette</li>
          <li>Link back to SEFGH when using our assets</li>
          <li>Use for editorial or informational purposes</li>
        </ul>
        <h3>Don&apos;t</h3>
        <ul>
          <li>Modify or distort the logo</li>
          <li>Change the logo colors</li>
          <li>Add effects like shadows or gradients to logo</li>
          <li>Use in a way that implies endorsement</li>
          <li>Use for merchandise without permission</li>
        </ul>
      </section>
      <section>
        <h2>Copyright and trademarks</h2>
        <p>SEFGH and the SEFGH logo belong to SEFGH. All other trademarks, logos, and brand names are the property of their respective owners.</p>
        <p>These brand assets are provided for use in accordance with these guidelines. By downloading or using these assets, you agree to follow these guidelines and all applicable trademark laws.</p>
      </section>
    </CompanyPage>
  );
}
