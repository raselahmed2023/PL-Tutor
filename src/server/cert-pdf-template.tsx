import path from "node:path";
import { Document, Font, Image as PdfImage, Page, Path, renderToBuffer, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";
import { trackLabel as formatTrackLabel } from "@/lib/tracks";

Font.register({
  family: "Noto Bengali",
  src: path.join(process.cwd(), "node_modules/@fontsource-variable/noto-sans-bengali/files/noto-sans-bengali-bengali-wght-normal.woff2"),
});

export interface CertificatePdfData {
  trackingNumber: string;
  learnerName: string;
  courseTitle: string;
  courseCode: string;
  selectedTrack: string | null;
  totalHours: number;
  startDate: string;
  finishedDate: string;
  issuedAt: Date;
  sha256Hash: string;
  verifyUrl: string;
  qrDataUrl: string;
}

const styles = StyleSheet.create({
  page: {
    backgroundColor: "#FAF9F6",
    color: "#202922",
    alignItems: "center",
    justifyContent: "center",
    fontFamily: "Helvetica",
  },
  watermark: {
    position: "absolute",
    top: 0,
    left: 0,
    width: 842,
    height: 595,
  },
  content: {
    width: "100%",
    height: "100%",
    paddingHorizontal: 52,
    paddingVertical: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  issuer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
  },
  emblem: {
    width: 34,
    height: 37,
    marginRight: 10,
  },
  wordmark: {
    fontFamily: "Times-Roman",
    fontSize: 22,
    color: "#202922",
  },
  wordmarkSub: {
    fontFamily: "Helvetica-Bold",
    fontSize: 6.5,
    letterSpacing: 2.6,
    color: "#566158",
    marginTop: 2,
  },
  title: {
    fontFamily: "Times-Roman",
    fontSize: 40,
    letterSpacing: -0.6,
    marginBottom: 8,
  },
  intro: {
    fontSize: 9.5,
    color: "#566158",
    marginTop: 6,
  },
  name: {
    fontFamily: ["Times-Italic", "Noto Bengali"],
    fontSize: 45,
    color: "#14532D",
    marginTop: 2,
    maxWidth: 700,
    textAlign: "center",
  },
  course: {
    fontFamily: ["Times-Roman", "Noto Bengali"],
    fontSize: 21,
    color: "#202922",
    marginTop: 4,
    maxWidth: 620,
    textAlign: "center",
  },
  details: {
    fontSize: 9,
    color: "#566158",
    marginTop: 10,
    textAlign: "center",
    maxWidth: 660,
  },
  footer: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginTop: 22,
  },
  signatures: {
    flexDirection: "row",
  },
  signatureBlock: {
    marginRight: 44,
  },
  signatureName: {
    fontFamily: "Times-Italic",
    fontSize: 18,
    color: "#202922",
  },
  signatureRole: {
    fontSize: 7.5,
    color: "#566158",
    marginTop: 2,
  },
  tracking: {
    alignItems: "flex-end",
    maxWidth: 190,
  },
  qr: {
    width: 64,
    height: 64,
    marginBottom: 4,
  },
  trackingLabel: {
    fontSize: 6.5,
    color: "#566158",
    letterSpacing: 1.2,
  },
  trackingNo: {
    fontFamily: "Courier",
    fontSize: 8.5,
    marginTop: 2,
  },
  hash: {
    fontFamily: "Courier",
    fontSize: 5.5,
    color: "#7a857c",
    marginTop: 2,
    textAlign: "right",
  },
});

function starPath(cx: number, cy: number, radius: number) {
  const points: string[] = [];
  const vertices = 16;
  for (let index = 0; index < vertices; index += 1) {
    const angle = (Math.PI * 2 * index) / vertices - Math.PI / 2;
    const distance = index % 2 === 0 ? radius : radius * 0.76;
    points.push(`${(cx + distance * Math.cos(angle)).toFixed(1)} ${(cy + distance * Math.sin(angle)).toFixed(1)}`);
  }
  return `M${points.join("L")}Z`;
}

function diamondPath(cx: number, cy: number, radius: number) {
  return `M${cx} ${cy - radius}L${cx + radius} ${cy}L${cx} ${cy + radius}L${cx - radius} ${cy}Z`;
}

function GirihWatermark() {
  const paths: string[] = [];
  const step = 74;
  const radius = 30;
  for (let y = -18; y <= 610; y += step) {
    for (let x = -18; x <= 860; x += step) {
      paths.push(starPath(x, y, radius));
      paths.push(diamondPath(x, y, radius * 0.37));
    }
  }
  return (
    <Svg style={styles.watermark} viewBox="0 0 842 595">
      {paths.map((d, index) => (
        <Path key={index} d={d} fill="none" stroke="#14532D" strokeWidth={0.8} strokeOpacity={0.09} />
      ))}
    </Svg>
  );
}

function AcademyEmblemPdf() {
  return (
    <Svg style={styles.emblem} viewBox="0 0 80 88">
      <Path
        d="M40 4v5m-20 2 3 4m34 0 3-4M13 24l5 2m44 0 5-2M27 33a13 13 0 1 1 26 0c0 5-3 8-6 12v7l17 23c2 3 0 6-4 6H20c-4 0-6-3-4-6l17-23v-7c-3-4-6-7-6-12ZM33 49h14M32 39V27h5a4 4 0 0 1 0 8h-5m12-8v12h6M19 75q12-8 23-3t19 0"
        fill="none"
        stroke="#14532D"
        strokeWidth={3.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

const dateFormat = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

function readableDate(value: string) {
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? value : dateFormat.format(date);
}

export function CertificatePdfDocument({ data }: { data: CertificatePdfData }) {
  const trackLabel = data.selectedTrack
    ? `${formatTrackLabel(data.selectedTrack)} Track · `
    : "";
  return (
    <Document
      title={`PL Academy Certificate — ${data.trackingNumber}`}
      author="PL Academy"
      subject={`Certificate of Completion for ${data.courseTitle}`}
      creator="PL Academy"
    >
      <Page size="A4" orientation="landscape" style={styles.page}>
        <GirihWatermark />
        <View style={styles.content}>
          <View style={styles.issuer}>
            <AcademyEmblemPdf />
            <View>
              <Text style={styles.wordmark}>PL Academy</Text>
              <Text style={styles.wordmarkSub}>PROFESSIONAL EDUCATION</Text>
            </View>
          </View>
          <Text style={styles.title}>Certificate of Completion</Text>
          <Text style={styles.intro}>This certifies that</Text>
          <Text style={[styles.name, { fontSize: Math.max(16, Math.min(45, 1300 / data.learnerName.length)) }]}>{data.learnerName}</Text>
          <Text style={styles.intro}>has successfully completed</Text>
          <Text style={[styles.course, { fontSize: Math.max(12, Math.min(21, 1400 / data.courseTitle.length)) }]}>{data.courseTitle}</Text>
          <Text style={styles.details}>
            {data.courseCode} · {data.totalHours} Hours · {trackLabel}
            {readableDate(data.startDate)} – {readableDate(data.finishedDate)} · Tracking No: {data.trackingNumber}
          </Text>
          <View style={styles.footer}>
            <View style={styles.signatures}>
              <View style={styles.signatureBlock}>
                <Text style={styles.signatureName}>Professor YT</Text>
                <Text style={styles.signatureRole}>Video instruction</Text>
              </View>
              <View style={styles.signatureBlock}>
                <Text style={styles.signatureName}>Professor Tou</Text>
                <Text style={styles.signatureRole}>Academic mentoring</Text>
              </View>
            </View>
            <View style={styles.tracking}>
              <PdfImage src={data.qrDataUrl} style={styles.qr} />
              <Text style={styles.trackingLabel}>VERIFICATION RECORD</Text>
              <Text style={styles.trackingNo}>{data.trackingNumber}</Text>
              <Text style={styles.hash}>{data.sha256Hash}</Text>
            </View>
          </View>
        </View>
      </Page>
    </Document>
  );
}

export function renderCertificatePdf(data: CertificatePdfData) {
  return renderToBuffer(<CertificatePdfDocument data={data} />);
}
