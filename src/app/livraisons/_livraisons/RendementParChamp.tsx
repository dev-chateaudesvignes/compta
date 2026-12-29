import { DECIMALES, type RendementCulture } from "@/lib/calculs/livraisons";
import { nombreAff, texteAff, type Aff } from "@/components/affichage";

const Cel = ({ a, gras }: { a: Aff; gras?: boolean }) => (
  <td className={`${gras ? "b" : ""}${a.aVerifier ? " averif" : ""}`.trim() || undefined}>{a.texte}</td>
);

export function RendementParChamp({ rendement }: { rendement: RendementCulture }) {
  const { lignes, sansChamp, total } = rendement;
  return (
    <>
      <h3 className="titre-rendement">Rendement par champ</h3>
      <table className="tableau-livraisons">
        <thead>
          <tr>
            <th scope="col">Champ</th>
            <th scope="col">Surface PAC (ha)</th>
            <th scope="col">Livré net (t)</th>
            <th scope="col">Rendement (t/ha)</th>
          </tr>
        </thead>
        <tbody>
          {lignes.map((r) => (
            <tr key={r.assolementId}>
              <Cel a={texteAff(r.nom)} gras />
              <Cel a={nombreAff(r.surfaceHa, DECIMALES.surfaceHa)} />
              <Cel a={nombreAff(r.livreT, DECIMALES.livreT)} />
              <Cel a={nombreAff(r.rendementTHa, DECIMALES.rendementTHa)} gras />
            </tr>
          ))}
          {sansChamp && (
            <tr>
              <td className="sans-champ">Sans champ</td>
              <td>—</td>
              <Cel a={nombreAff(sansChamp.livreT, DECIMALES.livreT)} />
              <td>—</td>
            </tr>
          )}
          <tr className="total">
            <td>Total de la culture</td>
            <Cel a={nombreAff(total.surfaceHa, DECIMALES.surfaceHa)} />
            <Cel a={nombreAff(total.livreT, DECIMALES.livreT)} />
            <Cel a={nombreAff(total.rendementTHa, DECIMALES.rendementTHa)} />
          </tr>
        </tbody>
      </table>
      <span className="formule">Rendement = livré net ÷ surface PAC</span>
    </>
  );
}
