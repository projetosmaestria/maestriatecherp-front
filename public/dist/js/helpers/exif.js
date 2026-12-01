/*
 * Leitura dos metadados EXIF de uma foto JPEG (só o que interessa à conferência): data e hora em que foi tirada,
 * localização (GPS) e aparelho. Sem biblioteca externa: lê o segmento APP1 "Exif" e os diretórios TIFF.
 *
 * const meta = await lerExif(blob);   // { data: "2026-11-03", hora: "14:22:05", latitude, longitude, aparelho } ou null
 */

const TAG_DATA_HORA = 0x0132;
const TAG_FABRICANTE = 0x010f;
const TAG_MODELO = 0x0110;
const TAG_EXIF = 0x8769;
const TAG_GPS = 0x8825;
const TAG_DATA_ORIGINAL = 0x9003;

const TAMANHOS = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };

function lerDiretorio(v, inicioTiff, deslocamento, le) {
    const tags = {};
    if (deslocamento + 2 > v.byteLength) return tags;
    const quantidade = v.getUint16(deslocamento, le);
    for (let i = 0; i < quantidade; i++) {
        const e = deslocamento + 2 + i * 12;
        if (e + 12 > v.byteLength) break;
        const tag = v.getUint16(e, le);
        const tipo = v.getUint16(e + 2, le);
        const n = v.getUint32(e + 4, le);
        const tamanho = (TAMANHOS[tipo] || 1) * n;
        const valor = tamanho > 4 ? inicioTiff + v.getUint32(e + 8, le) : e + 8;
        if (valor + tamanho > v.byteLength) continue;
        if (tipo === 2) {
            let s = "";
            for (let k = 0; k < n; k++) { const c = v.getUint8(valor + k); if (!c) break; s += String.fromCharCode(c); }
            tags[tag] = s.trim();
        } else if (tipo === 5 || tipo === 10) {
            tags[tag] = Array.from({ length: n }, (_, k) => {
                const num = tipo === 5 ? v.getUint32(valor + k * 8, le) : v.getInt32(valor + k * 8, le);
                const den = tipo === 5 ? v.getUint32(valor + k * 8 + 4, le) : v.getInt32(valor + k * 8 + 4, le);
                return den ? num / den : 0;
            });
        } else if (tipo === 3) {
            tags[tag] = v.getUint16(valor, le);
        } else if (tipo === 4) {
            tags[tag] = v.getUint32(valor, le);
        } else if (tipo === 1 || tipo === 7) {
            tags[tag] = String.fromCharCode(v.getUint8(valor));
        }
    }
    return tags;
}

function graus(dms, ref) {
    if (!Array.isArray(dms) || dms.length < 3) return null;
    const g = dms[0] + dms[1] / 60 + dms[2] / 3600;
    if (!isFinite(g) || (dms[0] === 0 && dms[1] === 0 && dms[2] === 0)) return null;
    return Math.round((ref === "S" || ref === "W" ? -g : g) * 1e6) / 1e6;
}

/** "AAAA:MM:DD HH:MM:SS" do EXIF -> { data: "AAAA-MM-DD", hora: "HH:MM:SS" } */
function dataHoraExif(texto) {
    const m = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(texto || "");
    if (!m || m[1] === "0000") return null;
    return { data: `${m[1]}-${m[2]}-${m[3]}`, hora: `${m[4]}:${m[5]}:${m[6]}` };
}

function analisar(buffer) {
    const v = new DataView(buffer);
    if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return null;
    let p = 2;
    while (p + 4 <= v.byteLength) {
        const marcador = v.getUint16(p);
        if ((marcador & 0xff00) !== 0xff00 || marcador === 0xffda) break;
        const tamanho = v.getUint16(p + 2);
        if (marcador === 0xffe1 && p + 10 <= v.byteLength && v.getUint32(p + 4) === 0x45786966) {
            const tiff = p + 10;
            const le = v.getUint16(tiff) === 0x4949;
            const ifd0 = lerDiretorio(v, tiff, tiff + v.getUint32(tiff + 4, le), le);
            const exif = ifd0[TAG_EXIF] ? lerDiretorio(v, tiff, tiff + ifd0[TAG_EXIF], le) : {};
            const gps = ifd0[TAG_GPS] ? lerDiretorio(v, tiff, tiff + ifd0[TAG_GPS], le) : {};
            const quando = dataHoraExif(exif[TAG_DATA_ORIGINAL]) || dataHoraExif(ifd0[TAG_DATA_HORA]);
            const latitude = graus(gps[2], gps[1]);
            const longitude = graus(gps[4], gps[3]);
            const fabricante = ifd0[TAG_FABRICANTE] || "";
            const modelo = ifd0[TAG_MODELO] || "";
            const aparelho = modelo.toLowerCase().startsWith(fabricante.toLowerCase()) ? modelo : [fabricante, modelo].filter(Boolean).join(" ");
            const temLocal = latitude !== null && longitude !== null;
            if (!quando && !temLocal && !aparelho) return null;
            return {
                data: quando ? quando.data : null, hora: quando ? quando.hora : null,
                latitude: temLocal ? latitude : null, longitude: temLocal ? longitude : null, aparelho: aparelho || null,
            };
        }
        p += 2 + tamanho;
    }
    return null;
}

/** Metadados da foto (Blob ou ArrayBuffer). Devolve null quando a imagem não tem EXIF (ex.: PNG, foto editada). */
export async function lerExif(arquivo) {
    try {
        // O EXIF fica no começo do arquivo: 256 KB bastam
        const buffer = arquivo instanceof ArrayBuffer ? arquivo : await arquivo.slice(0, 256 * 1024).arrayBuffer();
        return analisar(buffer);
    } catch (e) {
        return null;
    }
}
