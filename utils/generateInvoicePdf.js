import PDFDocument from 'pdfkit';
import { createHash } from 'node:crypto';

const formatDate = value => {
  const date = value ? new Date(value) : new Date();

  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const safe = value => {
  if (value === null || value === undefined) return '';
  return String(value);
};

const buildVerificationHash = order => {
  return createHash('sha256')
    .update(
      [
        safe(order.orderNumber),
        safe(order.invoiceNumber),
        safe(order.customerEmail),
        safe(order.transactionId),
        safe(order.amount),
        safe(order.currency),
        safe(order.paymentMethod),
        safe(order.paidAt || order.createdAt),
      ].join('|'),
    )
    .digest('hex');
};

export const generateInvoicePdfBuffer = order => {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 50,
      });

      const buffers = [];

      doc.on('data', chunk => buffers.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(buffers)));
      doc.on('error', reject);

      const company = {
        name: process.env.COMPANY_NAME || 'Zentrix IT Hub',
        email: process.env.COMPANY_EMAIL || process.env.MAIL_FROM_ADDRESS || '',
        phone: process.env.COMPANY_PHONE || '+8801772599936',
        address: process.env.COMPANY_ADDRESS || 'Dhaka, Bangladesh',
        website: process.env.COMPANY_WEBSITE || 'https://yourdomain.com',
      };

      const verificationHash = buildVerificationHash(order);

      // Save hash back to object if needed by caller
      order.invoiceVerificationHash = verificationHash;

      // Background card feel
      doc.rect(0, 0, doc.page.width, doc.page.height).fill('#f8fafc');
      doc.fillColor('#000000');

      // Main white panel
      doc.roundedRect(30, 30, 535, 770, 18).fill('#ffffff');

      // Header
      doc.roundedRect(30, 30, 535, 110, 18).fill('#f0fdf4');

      doc
        .fillColor('#166534')
        .fontSize(24)
        .font('Helvetica-Bold')
        .text(company.name, 50, 55);

      doc
        .fillColor('#475569')
        .fontSize(10)
        .font('Helvetica')
        .text(company.address, 50, 86)
        .text(`Email: ${company.email}`, 50, 101)
        .text(`Phone: ${company.phone}`, 50, 116);

      doc.roundedRect(405, 52, 120, 42, 10).fill('#16a34a');

      doc
        .fillColor('#ffffff')
        .fontSize(18)
        .font('Helvetica-Bold')
        .text('INVOICE', 430, 64);

      // Section helper
      const drawLabelValue = (label, value, x, y, width = 220) => {
        doc
          .fillColor('#64748b')
          .fontSize(10)
          .font('Helvetica-Bold')
          .text(label, x, y, { width });

        doc
          .fillColor('#0f172a')
          .fontSize(11)
          .font('Helvetica')
          .text(safe(value) || 'N/A', x, y + 14, { width });
      };

      // Invoice meta
      drawLabelValue('Invoice Number', order.invoiceNumber, 50, 165);
      drawLabelValue('Order Number', order.orderNumber, 50, 205);
      drawLabelValue(
        'Issue Date',
        formatDate(order.paidAt || order.createdAt),
        50,
        245,
      );

      drawLabelValue('Customer Name', order.customerName, 320, 165);
      drawLabelValue('Customer Email', order.customerEmail, 320, 205);
      drawLabelValue(
        'Payment Method',
        order.paymentMethod?.toUpperCase(),
        320,
        245,
      );

      // Bill to section
      doc
        .fillColor('#16a34a')
        .fontSize(12)
        .font('Helvetica-Bold')
        .text('BILL TO', 50, 300);

      doc.roundedRect(50, 322, 220, 92, 12).fill('#f8fafc');

      doc
        .fillColor('#0f172a')
        .fontSize(12)
        .font('Helvetica-Bold')
        .text(safe(order.customerName), 65, 340);

      doc
        .fillColor('#475569')
        .fontSize(10)
        .font('Helvetica')
        .text(safe(order.customerEmail), 65, 360, { width: 180 })
        .text(safe(order.customerPhone || 'Phone not provided'), 65, 378, {
          width: 180,
        })
        .text(safe(order.customerCountry || 'Country not provided'), 65, 396, {
          width: 180,
        });

      // Payment info section
      doc
        .fillColor('#16a34a')
        .fontSize(12)
        .font('Helvetica-Bold')
        .text('PAYMENT INFO', 320, 300);

      doc.roundedRect(320, 322, 205, 92, 12).fill('#f8fafc');

      doc
        .fillColor('#475569')
        .fontSize(10)
        .font('Helvetica-Bold')
        .text('Transaction ID', 335, 340);

      doc
        .fillColor('#0f172a')
        .fontSize(11)
        .font('Helvetica')
        .text(safe(order.transactionId), 335, 355, { width: 170 });

      doc
        .fillColor('#475569')
        .fontSize(10)
        .font('Helvetica-Bold')
        .text('Payment Status', 335, 382);

      doc
        .fillColor('#166534')
        .fontSize(11)
        .font('Helvetica-Bold')
        .text(safe(order.paymentStatus || 'paid').toUpperCase(), 335, 397);

      // Table header
      doc.roundedRect(50, 445, 475, 32, 8).fill('#dcfce7');

      doc
        .fillColor('#166534')
        .fontSize(10)
        .font('Helvetica-Bold')
        .text('Package / Service', 65, 456)
        .text('Category', 255, 456)
        .text('Delivery', 360, 456)
        .text('Amount', 450, 456);

      // Table row
      doc.roundedRect(50, 485, 475, 54, 8).fill('#f8fafc');

      doc
        .fillColor('#0f172a')
        .fontSize(10)
        .font('Helvetica')
        .text(safe(order.packageName), 65, 497, { width: 170 })
        .text(safe(order.packageCategory || 'General'), 255, 497, { width: 85 })
        .text(
          order.packageDeliveryDays
            ? `${order.packageDeliveryDays} Days`
            : 'Custom',
          360,
          497,
          { width: 65 },
        )
        .text(
          `${safe(order.amount)} ${safe(order.currency || 'BDT')}`,
          450,
          497,
          {
            width: 60,
            align: 'right',
          },
        );

      // Features section
      doc
        .fillColor('#16a34a')
        .fontSize(12)
        .font('Helvetica-Bold')
        .text('PACKAGE FEATURES', 50, 565);

      doc.roundedRect(50, 587, 300, 110, 12).fill('#f8fafc');

      const features = Array.isArray(order.packageFeatures)
        ? order.packageFeatures.slice(0, 6)
        : [];

      if (features.length) {
        let featureY = 605;
        features.forEach(feature => {
          doc
            .fillColor('#16a34a')
            .fontSize(12)
            .font('Helvetica-Bold')
            .text('•', 65, featureY);

          doc
            .fillColor('#334155')
            .fontSize(10)
            .font('Helvetica')
            .text(safe(feature), 80, featureY, { width: 245 });

          featureY += 18;
        });
      } else {
        doc
          .fillColor('#64748b')
          .fontSize(10)
          .font('Helvetica')
          .text(
            'Custom package features will be delivered as agreed.',
            65,
            610,
            {
              width: 255,
            },
          );
      }

      // Total box
      doc.roundedRect(370, 587, 155, 110, 12).fill('#ecfdf5');

      doc
        .fillColor('#166534')
        .fontSize(11)
        .font('Helvetica-Bold')
        .text('TOTAL PAID', 388, 610);

      doc
        .fillColor('#0f172a')
        .fontSize(24)
        .font('Helvetica-Bold')
        .text(
          `${safe(order.amount)} ${safe(order.currency || 'BDT')}`,
          388,
          634,
          {
            width: 120,
          },
        );

      doc
        .fillColor('#64748b')
        .fontSize(9)
        .font('Helvetica')
        .text('Payment received and manually verified by admin.', 388, 668, {
          width: 115,
        });

      // Notes / authenticity
      doc
        .fillColor('#16a34a')
        .fontSize(12)
        .font('Helvetica-Bold')
        .text('AUTHENTICITY & NOTES', 50, 720);

      doc.roundedRect(50, 742, 475, 38, 10).fill('#f8fafc');

      doc
        .fillColor('#475569')
        .fontSize(8)
        .font('Helvetica')
        .text(`Verification Hash: ${verificationHash}`, 62, 755, {
          width: 450,
        });

      // Signature
      doc
        .strokeColor('#94a3b8')
        .lineWidth(1)
        .moveTo(385, 710)
        .lineTo(510, 710)
        .stroke();

      doc
        .fillColor('#0f172a')
        .fontSize(11)
        .font('Helvetica-Bold')
        .text(
          process.env.INVOICE_SIGNATURE_NAME || 'Authorized Signature',
          385,
          716,
        );

      doc
        .fillColor('#64748b')
        .fontSize(9)
        .font('Helvetica')
        .text(
          process.env.INVOICE_SIGNATURE_TITLE || 'Billing & Accounts',
          385,
          732,
        );

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
};

export const generateInvoiceVerificationHash = buildVerificationHash;
