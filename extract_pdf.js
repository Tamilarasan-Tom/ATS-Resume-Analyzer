const fs = require('fs');
const { PDFParse } = require('pdf-parse');

const pdfPath = 'C:\\Users\\tamil\\OneDrive\\Desktop\\Sujith\\R. Sujith Kumar_01030726.pdf';
const outputPath = 'c:\\Users\\tamil\\OneDrive\\Documents\\Resume Project\\resume_text.txt';

async function run() {
  try {
    const dataBuffer = fs.readFileSync(pdfPath);
    const parser = new PDFParse({ data: dataBuffer });
    const result = await parser.getText();
    await parser.destroy();
    
    fs.writeFileSync(outputPath, result.text, 'utf8');
    console.log("PDF parsed successfully. Text written to resume_text.txt");
    console.log("Snippet:");
    console.log(result.text.substring(0, 500));
  } catch (err) {
    console.error("Error parsing PDF:", err);
  }
}

run();
