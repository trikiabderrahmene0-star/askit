import jsPDF from "jspdf";
import QRCode from "qrcode";

export interface StudentCredentialPdfItem {
  id?: string;
  fullName: string;
  username: string;
  password: string;
  classId: string | null;
}

const SITE_URL = "https://abaskit.vercel.app/";

async function loadLogoAsset(
  url = "/logo.png"
): Promise<{ dataUrl: string; width: number; height: number } | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;

    const contentType = res.headers.get("content-type") || "";
    if (!contentType.startsWith("image/")) return null;

    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);

    try {
      return await new Promise<{
        dataUrl: string;
        width: number;
        height: number;
      } | null>((resolve) => {
        const img = new Image();
        img.onload = () => {
          const maxW = 400;
          const maxH = 400;
          let w = img.naturalWidth || 200;
          let h = img.naturalHeight || 200;

          if (w > maxW || h > maxH) {
            const scale = Math.min(maxW / w, maxH / h);
            w = Math.round(w * scale);
            h = Math.round(h * scale);
          }

          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve(null);
            return;
          }

          ctx.drawImage(img, 0, 0, w, h);
          resolve({
            dataUrl: canvas.toDataURL("image/png"),
            width: w,
            height: h,
          });
        };
        img.onerror = () => resolve(null);
        img.src = objectUrl;
      });
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return null;
  }
}

export async function downloadStudentCredentialsPdf(
  credentials: StudentCredentialPdfItem[],
  classMap: Map<string, string>
) {
  if (!credentials || credentials.length === 0) return;

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  const [logoAsset, qrDataUrl] = await Promise.all([
    loadLogoAsset("/logo.png"),
    QRCode.toDataURL(SITE_URL, {
      width: 320,
      margin: 1,
      color: {
        dark: "#143628",
        light: "#FFFFFF",
      },
    }),
  ]);

  const studentSteps = [
    {
      title: "1. Tableau de bord",
      desc: "Visualise dès ta connexion tes examens à venir, tes dernières notes et l'ensemble de ta progression.",
    },
    {
      title: "2. S'entraîner",
      desc: "Réalise les séries d'exercices interactifs préparées par ton professeur pour réviser chaque chapitre à ton rythme.",
    },
    {
      title: "3. Sessions d'examen",
      desc: "Passe tes évaluations en ligne dans les conditions prévues et envoie directement ta copie à ton professeur.",
    },
    {
      title: "4. Mes documents",
      desc: "Consulte et télécharge tes cours et fiches de révision partagés en classe, ou dépose tes travaux demandés.",
    },
    {
      title: "5. Mes notes",
      desc: "Suis tes résultats détaillés matière par matière, tes moyennes et télécharge tes bulletins officiels en PDF.",
    },
    {
      title: "6. Contacter mon prof",
      desc: "Échange directement avec ton professeur via la messagerie intégrée si tu as une question sur un cours.",
    },
  ];

  credentials.forEach((cred, index) => {
    if (index > 0) {
      doc.addPage();
    }

    const classLabel = cred.classId
      ? classMap.get(cred.classId) || "Non assignée"
      : "Non assignée";

    // =========================================================================
    // 1. BANDEAU SUPÉRIEUR & EN-TÊTE (LOGO + ASKIT + MADE BY ABDERR)
    // =========================================================================
    doc.setFillColor(20, 54, 40);
    doc.rect(0, 0, pageWidth, 6, "F");

    let headerLeftX = margin;
    if (logoAsset) {
      const maxLogoH = 18;
      const ratio = logoAsset.width / logoAsset.height;
      const logoW = Math.min(22, maxLogoH * ratio);
      const logoH = logoW / ratio;
      doc.addImage(
        logoAsset.dataUrl,
        "PNG",
        margin,
        12,
        logoW,
        logoH,
        undefined,
        "FAST"
      );
      headerLeftX = margin + logoW + 5;
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(17);
    doc.setTextColor(20, 54, 40);
    doc.text("Askit", headerLeftX, 18.5);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(92, 116, 105);
    doc.text("Plateforme pédagogique — Espace Élève", headerLeftX, 24);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(45, 106, 79);
    doc.text("made by abderr", headerLeftX, 29);

    // Badge droit
    doc.setFillColor(230, 242, 236);
    doc.roundedRect(pageWidth - margin - 64, 12, 64, 18, 3, 3, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(20, 54, 40);
    doc.text("FICHE D'IDENTIFIANTS", pageWidth - margin - 32, 19, {
      align: "center",
    });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(45, 106, 79);
    doc.text(
      `Éditée le ${new Date().toLocaleDateString("fr-FR")}`,
      pageWidth - margin - 32,
      25.5,
      { align: "center" }
    );

    // =========================================================================
    // 2. CARTE IDENTITÉ & IDENTIFIANTS DE CONNEXION
    // =========================================================================
    doc.setDrawColor(223, 216, 200);
    doc.setFillColor(250, 249, 245);
    doc.roundedRect(margin, 36, contentWidth, 42, 3.5, 3.5, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(20, 54, 40);
    doc.text(`Élève : ${cred.fullName}`, margin + 5, 44);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(45, 106, 79);
    doc.text(`Classe : ${classLabel}`, pageWidth - margin - 5, 44, {
      align: "right",
    });

    const boxGap = 6;
    const credBoxW = (contentWidth - 10 - boxGap) / 2;
    const credBoxY = 49;
    const credBoxH = 24;

    // Boîte Nom d'utilisateur
    doc.setDrawColor(198, 224, 211);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(margin + 5, credBoxY, credBoxW, credBoxH, 2.5, 2.5, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(92, 116, 105);
    doc.text("NOM D'UTILISATEUR", margin + 9, credBoxY + 6.5);

    doc.setFont("courier", "bold");
    doc.setFontSize(13.5);
    doc.setTextColor(20, 54, 40);
    doc.text(cred.username, margin + 9, credBoxY + 16.5);

    // Boîte Mot de passe
    const passBoxX = margin + 5 + credBoxW + boxGap;
    doc.setDrawColor(198, 224, 211);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(passBoxX, credBoxY, credBoxW, credBoxH, 2.5, 2.5, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(92, 116, 105);
    doc.text("MOT DE PASSE PROVISOIRE", passBoxX + 4, credBoxY + 6.5);

    doc.setFont("courier", "bold");
    doc.setFontSize(13.5);
    doc.setTextColor(20, 54, 40);
    doc.text(cred.password, passBoxX + 4, credBoxY + 16.5);

    // =========================================================================
    // 3. ACCÈS AU SITE + QR CODE VERS HTTPS://ABASKIT.VERCEL.APP/
    // =========================================================================
    const accessY = 84;
    const accessH = 48;
    const qrCardW = 46;
    const leftCardW = contentWidth - qrCardW - 5;

    // Encadré gauche : Étapes de connexion
    doc.setDrawColor(223, 216, 200);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(margin, accessY, leftCardW, accessH, 3.5, 3.5, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(20, 54, 40);
    doc.text("Comment accéder au site ?", margin + 5, accessY + 8);

    const loginSteps = [
      {
        num: "1",
        text: "Scanne le QR code ci-contre ou ouvre ton navigateur sur :",
        highlight: SITE_URL,
      },
      {
        num: "2",
        text: "Saisis ton nom d'utilisateur et ton mot de passe indiqués ci-dessus.",
        highlight: "",
      },
      {
        num: "3",
        text: "Clique sur « Se connecter » pour ouvrir ton espace élève.",
        highlight: "",
      },
    ];

    let stepCursorY = accessY + 16;
    for (const st of loginSteps) {
      doc.setFillColor(20, 54, 40);
      doc.circle(margin + 7.5, stepCursorY - 1.2, 2.6, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(255, 255, 255);
      doc.text(st.num, margin + 7.5, stepCursorY - 0.2, { align: "center" });

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.8);
      doc.setTextColor(40, 55, 48);
      doc.text(st.text, margin + 12.5, stepCursorY);

      if (st.highlight) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9);
        doc.setTextColor(45, 106, 79);
        doc.text(st.highlight, margin + 12.5, stepCursorY + 4.5);
        stepCursorY += 13;
      } else {
        stepCursorY += 9.5;
      }
    }

    // Encadré droit : QR Code
    const qrBoxX = margin + leftCardW + 5;
    doc.setDrawColor(45, 106, 79);
    doc.setFillColor(250, 249, 245);
    doc.roundedRect(qrBoxX, accessY, qrCardW, accessH, 3.5, 3.5, "FD");

    const qrSize = 33;
    doc.addImage(
      qrDataUrl,
      "PNG",
      qrBoxX + (qrCardW - qrSize) / 2,
      accessY + 3.5,
      qrSize,
      qrSize,
      undefined,
      "FAST"
    );

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(20, 54, 40);
    doc.text("Scanne pour accéder", qrBoxX + qrCardW / 2, accessY + 40.5, {
      align: "center",
    });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(45, 106, 79);
    doc.text("abaskit.vercel.app", qrBoxX + qrCardW / 2, accessY + 44.5, {
      align: "center",
    });

    // =========================================================================
    // 4. GUIDE ÉTAPE PAR ÉTAPE : CE QU'IL Y A DANS TON ESPACE ÉLÈVE
    // =========================================================================
    const guideStartY = 138;
    doc.setFillColor(20, 54, 40);
    doc.roundedRect(margin, guideStartY, contentWidth, 9.5, 2.5, 2.5, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.8);
    doc.setTextColor(255, 255, 255);
    doc.text(
      "DÉCOUVRE TON ESPACE ÉLÈVE ÉTAPE PAR ÉTAPE",
      margin + 5,
      guideStartY + 6.3
    );

    let cardY = guideStartY + 13;
    const cardH = 18.5;
    const cardGap = 2.2;

    for (const item of studentSteps) {
      doc.setDrawColor(223, 216, 200);
      doc.setFillColor(250, 249, 245);
      doc.roundedRect(margin, cardY, contentWidth, cardH, 2.5, 2.5, "FD");

      // Pastille verte à gauche
      doc.setFillColor(230, 242, 236);
      doc.roundedRect(margin + 3.5, cardY + 3.2, 42, 6, 1.5, 1.5, "F");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.8);
      doc.setTextColor(20, 54, 40);
      doc.text(item.title, margin + 5.5, cardY + 7.3);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(55, 70, 63);
      const wrapped = doc.splitTextToSize(item.desc, contentWidth - 11);
      doc.text(wrapped, margin + 5.5, cardY + 13.5);

      cardY += cardH + cardGap;
    }

    // =========================================================================
    // 5. PIED DE PAGE (CONFIDENTIALITÉ + MADE BY ABDERR)
    // =========================================================================
    const footerY = pageHeight - 15;
    doc.setDrawColor(223, 216, 200);
    doc.line(margin, footerY - 3, pageWidth - margin, footerY - 3);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(92, 116, 105);
    doc.text(
      "Conserve précieusement cette fiche personnelle pour te connecter en classe ou à la maison.",
      margin,
      footerY + 1.5
    );

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(20, 54, 40);
    doc.text(
      "Askit • made by abderr",
      pageWidth - margin,
      footerY + 1.5,
      { align: "right" }
    );

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.8);
    doc.setTextColor(45, 106, 79);
    doc.text(SITE_URL, margin, footerY + 6);
  });

  if (credentials.length === 1) {
    const cleanName = credentials[0].fullName.replace(/[^a-zA-Z0-9_-]/g, "_");
    doc.save(`Fiche_Identifiants_${cleanName}.pdf`);
  } else {
    doc.save(`Fiches_Identifiants_Eleves_${credentials.length}.pdf`);
  }
}
