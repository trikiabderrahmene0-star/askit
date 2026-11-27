"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export interface BulletinGradeItem {
  id: string;
  title: string;
  subject: string;
  score: number | null;
  max_score: number | null;
  coefficient: number | null;
  is_absent?: boolean | null;
  comment?: string | null;
}

export interface PublishedBulletinInfo {
  periodLabel: string;
  periodType?: string;
  average20: number;
  appreciation?: string | null;
  publishedAt?: string | null;
}

interface BulletinPdfButtonProps {
  studentName: string;
  className?: string;
  academicYear?: string;
  teacherName?: string;
  logoUrl?: string;
  signatureUrl?: string;
  bulletin: PublishedBulletinInfo;
  grades: BulletinGradeItem[];
}

async function loadImageAsset(
  url: string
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
          const maxW = 450;
          const maxH = 220;
          let w = img.naturalWidth || 200;
          let h = img.naturalHeight || 100;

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

export default function BulletinPdfButton({
  studentName,
  className = "Non renseignée",
  academicYear = "2026-2027",
  teacherName,
  logoUrl = "/logo.png",
  signatureUrl = "/signature.png",
  bulletin,
  grades,
}: BulletinPdfButtonProps) {
  const [generating, setGenerating] = useState(false);

  async function handleExportPdf() {
    setGenerating(true);
    try {
      const doc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
        compress: true,
      });

      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 14;

      const [logoAsset, signatureAsset] = await Promise.all([
        loadImageAsset(logoUrl),
        loadImageAsset(signatureUrl),
      ]);

      // =====================================================================
      // 1. EN-TÊTE : LOGO + TITRE DU BULLETIN
      // =====================================================================
      doc.setFillColor(20, 54, 40);
      doc.rect(0, 0, pageWidth, 6, "F");

      let headerLeftX = margin;
      if (logoAsset) {
        const maxLogoH = 18;
        const ratio = logoAsset.width / logoAsset.height;
        const logoW = Math.min(38, maxLogoH * ratio);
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
        headerLeftX = margin + logoW + 6;
      }

      doc.setFont("helvetica", "bold");
      doc.setFontSize(13);
      doc.setTextColor(20, 54, 40);
      doc.text(
        teacherName?.trim() || "Suivi & Bilan Pédagogique",
        headerLeftX,
        18
      );

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(92, 116, 105);
      doc.text(`Année : ${academicYear}`, headerLeftX, 24);
      doc.text("Relevé des notes et observations", headerLeftX, 29);

      // Badge période à droite
      doc.setFillColor(230, 242, 236);
      doc.roundedRect(pageWidth - margin - 62, 12, 62, 18, 3, 3, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(20, 54, 40);
      doc.text("BULLETIN DE NOTES", pageWidth - margin - 31, 19, {
        align: "center",
      });
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(45, 106, 79);
      doc.text(bulletin.periodLabel, pageWidth - margin - 31, 25.5, {
        align: "center",
      });

      // =====================================================================
      // 2. ENCADRÉ ÉLÈVE
      // =====================================================================
      doc.setDrawColor(223, 216, 200);
      doc.setFillColor(250, 249, 245);
      doc.roundedRect(margin, 36, pageWidth - margin * 2, 18, 3, 3, "FD");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(20, 54, 40);
      doc.text(`Élève : ${studentName}`, margin + 5, 43.5);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(74, 99, 88);
      doc.text(`Groupe / Classe : ${className}`, margin + 5, 50);

      const pubDateText = bulletin.publishedAt
        ? `Publié le ${new Date(bulletin.publishedAt).toLocaleDateString("fr-FR")}`
        : `Édité le ${new Date().toLocaleDateString("fr-FR")}`;
      doc.text(pubDateText, pageWidth - margin - 5, 47, { align: "right" });

      // =====================================================================
      // 3. REGROUPEMENT DES NOTES PAR MATIÈRE & TABLEAU DÉTAILLÉ
      // =====================================================================
      const grouped = new Map<string, BulletinGradeItem[]>();
      for (const g of grades) {
        const subj = (g.subject || "Autre").trim();
        if (!grouped.has(subj)) grouped.set(subj, []);
        grouped.get(subj)!.push(g);
      }

      const sortedSubjects = Array.from(grouped.keys()).sort((a, b) =>
        a.localeCompare(b, "fr")
      );

      const tableRows = sortedSubjects.map((subject) => {
        const items = grouped.get(subject) || [];
        let weightedSum = 0;
        let coeffSum = 0;

        const detailsLines: string[] = [];
        const observationsLines: string[] = [];

        for (const item of items) {
          const max = Number(item.max_score) > 0 ? Number(item.max_score) : 20;
          const coeff =
            Number(item.coefficient) > 0 ? Number(item.coefficient) : 1;

          if (item.is_absent) {
            detailsLines.push(`• ${item.title} : Absent (coeff. ${coeff})`);
          } else if (item.score !== null && item.score !== undefined) {
            const sc = Number(item.score);
            weightedSum += (sc / max) * 20 * coeff;
            coeffSum += coeff;
            detailsLines.push(
              `• ${item.title} : ${sc}/${max} (coeff. ${coeff})`
            );
          } else {
            detailsLines.push(`• ${item.title} : Non noté`);
          }

          if (item.comment && item.comment.trim()) {
            observationsLines.push(`• ${item.title} : ${item.comment.trim()}`);
          }
        }

        const avgText =
          coeffSum > 0 ? `${(weightedSum / coeffSum).toFixed(2)} / 20` : "-";

        return [
          subject,
          detailsLines.join("\n") || "Aucune évaluation",
          avgText,
          observationsLines.join("\n") || "—",
        ];
      });

      if (tableRows.length === 0) {
        tableRows.push([
          "—",
          "Aucune note détaillée enregistrée pour cette période.",
          "-",
          "—",
        ]);
      }

      autoTable(doc, {
        startY: 60,
        margin: { left: margin, right: margin },
        head: [["Matière", "Détail des notes", "Moy. /20", "Observations"]],
        body: tableRows,
        theme: "grid",
        headStyles: {
          fillColor: [20, 54, 40],
          textColor: [255, 255, 255],
          fontStyle: "bold",
          fontSize: 9.5,
          halign: "left",
        },
        bodyStyles: {
          fontSize: 8.8,
          textColor: [30, 41, 35],
          cellPadding: 3.5,
          valign: "top",
        },
        alternateRowStyles: {
          fillColor: [250, 249, 245],
        },
        columnStyles: {
          0: { cellWidth: 36, fontStyle: "bold", textColor: [20, 54, 40] },
          1: { cellWidth: 62 },
          2: {
            cellWidth: 24,
            halign: "center",
            fontStyle: "bold",
            textColor: [20, 54, 40],
          },
          3: { cellWidth: "auto" },
        },
      });

      // =====================================================================
      // 4. MOYENNE GÉNÉRALE + OBSERVATION DU PROFESSEUR + SIGNATURE
      // =====================================================================
      const lastY =
        (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable
          ?.finalY || 140;

      let currentY = lastY + 8;

      if (currentY + 68 > pageHeight - margin) {
        doc.addPage();
        currentY = 20;
      }

      // Bloc Moyenne générale
      doc.setFillColor(20, 54, 40);
      doc.roundedRect(margin, currentY, pageWidth - margin * 2, 13, 2.5, 2.5, "F");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(255, 255, 255);
      doc.text("MOYENNE GÉNÉRALE DE LA PÉRIODE :", margin + 5, currentY + 8.5);

      doc.setFontSize(12);
      doc.text(
        `${Number(bulletin.average20).toFixed(2)} / 20`,
        pageWidth - margin - 5,
        currentY + 8.5,
        { align: "right" }
      );

      currentY += 18;

      // Bloc Observation du professeur
      const appreciationText =
        bulletin.appreciation?.trim() ||
        "Aucune observation renseignée pour cette période.";
      const wrappedAppreciation = doc.splitTextToSize(
        appreciationText,
        pageWidth - margin * 2 - 10
      );
      const boxHeight = Math.max(22, wrappedAppreciation.length * 4.8 + 12);

      doc.setDrawColor(223, 216, 200);
      doc.setFillColor(250, 249, 245);
      doc.roundedRect(
        margin,
        currentY,
        pageWidth - margin * 2,
        boxHeight,
        2.5,
        2.5,
        "FD"
      );

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(20, 54, 40);
      doc.text("Observation du professeur :", margin + 5, currentY + 6.5);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.2);
      doc.setTextColor(55, 70, 63);
      doc.text(wrappedAppreciation, margin + 5, currentY + 12.5);

      currentY += boxHeight + 10;

      if (currentY + 34 > pageHeight - margin) {
        doc.addPage();
        currentY = 20;
      }

      // =====================================================================
      // 5. ZONE SIGNATURE DU PROFESSEUR EN BAS À DROITE
      // =====================================================================
      const sigBoxW = 72;
      const sigBoxH = 32;
      const sigX = pageWidth - margin - sigBoxW;

      doc.setDrawColor(200, 208, 204);
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(sigX, currentY, sigBoxW, sigBoxH, 2.5, 2.5, "FD");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.8);
      doc.setTextColor(20, 54, 40);
      doc.text(
        teacherName?.trim()
          ? `Le Professeur : ${teacherName.trim()}`
          : "Signature du professeur",
        sigX + sigBoxW / 2,
        currentY + 5.5,
        { align: "center" }
      );

      if (signatureAsset) {
        const maxSigW = sigBoxW - 14;
        const maxSigH = sigBoxH - 10;
        const ratio = signatureAsset.width / signatureAsset.height;
        let drawW = maxSigW;
        let drawH = drawW / ratio;
        if (drawH > maxSigH) {
          drawH = maxSigH;
          drawW = drawH * ratio;
        }
        doc.addImage(
          signatureAsset.dataUrl,
          "PNG",
          sigX + (sigBoxW - drawW) / 2,
          currentY + 7 + (maxSigH - drawH) / 2,
          drawW,
          drawH,
          undefined,
          "FAST"
        );
      }

      const cleanName = studentName.replace(/[^a-zA-Z0-9_-]/g, "_");
      const cleanPeriod = bulletin.periodLabel.replace(/[^a-zA-Z0-9_-]/g, "_");
      doc.save(`Bulletin_${cleanName}_${cleanPeriod}.pdf`);
    } finally {
      setGenerating(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleExportPdf}
      disabled={generating}
      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs font-bold shadow-xs transition cursor-pointer disabled:opacity-50"
    >
      {generating ? (
        <>
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          <span>Création du PDF...</span>
        </>
      ) : (
        <>
          <Download className="w-3.5 h-3.5" />
          <span>Exporter le bulletin (PDF)</span>
        </>
      )}
    </button>
  );
}
