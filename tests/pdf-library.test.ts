import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { MAX_PDF_BYTES, parsePdfIndex, validatePdfFile } from '../src/lib/documents/types';

const sample = { id: 'pdf-test', title: 'Prueba', filename: 'prueba.pdf', size: 20, pageCount: 1, favorite: false, createdAt: '2026-12-03T10:00:00Z', updatedAt: '2026-12-03T10:00:00Z' };

test('PDF catalog rejects corrupt entries rather than silently dropping documents', () => {
  assert.deepEqual(parsePdfIndex([]), []);
  assert.deepEqual(parsePdfIndex([sample]), [sample]);
  for (const value of [null, {}, [sample, sample], [{ ...sample, id: '../other' }], [{ ...sample, pageCount: 0 }], [{ ...sample, favorite: 'yes' }], [{ ...sample, updatedAt: 'yesterday' }]]) {
    assert.throws(() => parsePdfIndex(value));
  }
});

test('PDF import checks file content independently of extension and MIME', async () => {
  await validatePdfFile(new File(['%PDF-1.7\n'], 'document.pdf', { type: 'application/pdf' }));
  await assert.rejects(() => validatePdfFile(new File(['<html>not a PDF</html>'], 'fake.pdf', { type: 'application/pdf' })), /PDF válido/);
  await assert.rejects(() => validatePdfFile(new File([], 'empty.pdf')), /PDF válido/);
});

test('PDF import rejects oversized input before reading it', async () => {
  const file = { size: MAX_PDF_BYTES + 1, slice: () => { throw new Error('Must not read oversized input'); } } as unknown as File;
  await assert.rejects(() => validatePdfFile(file), /100 MB/);
});
