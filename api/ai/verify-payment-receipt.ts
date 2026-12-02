import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

interface Req {
  method?: string;
  body?: Record<string, unknown>;
}

interface Res {
  status: (code: number) => { json: (data: unknown) => void };
}

function normalizeEgyptPhone(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '');
  if (digits.startsWith('201') && digits.length === 12) {
    return `0${digits.slice(2)}`;
  }
  return digits;
}

function formatFriendlyError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err || '');
  if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.includes('high demand')) {
    return {
      status: 503,
      message: 'الذكاء الاصطناعي عليه ضغط مؤقت الآن، يرجى المحاولة بعد ثوانٍ أو إرسال الإيصال على واتساب.',
    };
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'تم تجاوز حد الطلبات المؤقت، يرجى الانتظار لحظة أو إرسال الإيصال على واتساب.',
    };
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('403') || raw.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message: 'تعذر التحقق التلقائي حالياً (GEMINI_API_KEY). يمكنك إرسال صورة الإيصال عبر واتساب.',
    };
  }
  return {
    status: 500,
    message: raw || 'تعذر قراءة صورة الإيصال حالياً، جرّب صورة أوضح أو أرسلها على واتساب.',
  };
}

export default async function handler(req: Req, res: Res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body = req.body ?? {};
    const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
    const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim() : 'image/jpeg';
    const expectedAmountEgp =
      typeof body.expectedAmountEgp === 'number' ? Math.max(0, body.expectedAmountEgp) : 0;
    const expectedVodafoneNumber =
      typeof body.expectedVodafoneNumber === 'string' ? body.expectedVodafoneNumber.trim() : '';
    const itemTitle = typeof body.itemTitle === 'string' ? body.itemTitle.trim() : '';
    const lang = body.lang === 'en' ? 'en' : 'ar';

    if (!imageBase64 || !mimeType.startsWith('image/')) {
      return res.status(400).json({
        error:
          lang === 'ar'
            ? 'يرجى رفع صورة واضحة لرسالة الدفع (فودافون كاش).'
            : 'Please upload a valid payment receipt image.',
      });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      return res.status(503).json({
        error:
          lang === 'ar'
            ? 'التحقق التلقائي غير مفعّل على السيرفر حالياً (GEMINI_API_KEY) — يمكنك إرسال الصورة عبر واتساب.'
            : 'Automatic verification is not configured on the server; please send via WhatsApp.',
      });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const normalizedExpectedPhone = normalizeEgyptPhone(expectedVodafoneNumber);
    const hasRealExpectedPhone =
      normalizedExpectedPhone.length >= 10 && normalizedExpectedPhone !== '01000000000';

    const prompt = `You are a strict payment-receipt verifier for an Egyptian educational store accepting Vodafone Cash (فودافون كاش) transfers.
Inspect the attached screenshot carefully.
Order Item: "${itemTitle || 'Educational Digital File'}"
Expected Amount: ${expectedAmountEgp > 0 ? `${expectedAmountEgp} EGP` : 'Any valid transfer amount'}
Expected Recipient Wallet: ${hasRealExpectedPhone ? normalizedExpectedPhone : 'Not strictly enforced if omitted'}

Evaluate and return JSON with:
1. "isReceipt": true ONLY if the image is genuinely a completed/successful Vodafone Cash SMS, Ana Vodafone app transfer receipt, or Egyptian e-wallet/bank transfer confirmation (e.g. "تم تحويل مبلغ ... جنيه بنجاح", "Transfer Successful"). Return false if it is a random photo, blank screenshot, failed transaction, or an unconfirmed input screen before sending.
2. "detectedAmountEgp": the numeric amount in EGP shown as transferred in the receipt (0 if none found).
3. "detectedRecipient": the recipient phone number or wallet shown in the receipt if visible (empty string if not shown).
4. "transactionRef": the transaction/reference ID if shown (empty string if none).
5. "recipientLooksWrong": true ONLY if a recipient phone number IS clearly visible in the receipt AND it is definitely a completely different phone number from "${normalizedExpectedPhone}" (ignore formatting/country code 20 differences). If the receipt doesn't display the full recipient number or expected number isn't enforced, set false.
6. "reason": a short, polite 1-sentence message in ${lang === 'ar' ? 'Egyptian Arabic' : 'English'} explaining the verification result.`;

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        isReceipt: { type: Type.BOOLEAN },
        detectedAmountEgp: { type: Type.NUMBER },
        detectedRecipient: { type: Type.STRING },
        transactionRef: { type: Type.STRING },
        recipientLooksWrong: { type: Type.BOOLEAN },
        reason: { type: Type.STRING },
      },
      required: ['isReceipt', 'detectedAmountEgp', 'recipientLooksWrong', 'reason'],
    };

    const attempts: Array<{ model: string; delayMs: number; useLowThinking: boolean }> = [
      { model: 'gemini-4-hydrogen', delayMs: 0, useLowThinking: true },
      { model: 'gemini-3.1-flash-lite', delayMs: 500, useLowThinking: false },
    ];

    let response: Awaited<ReturnType<typeof ai.models.generateContent>> | undefined;
    let lastError: unknown;

    for (const step of attempts) {
      if (step.delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, step.delayMs));
      }
      try {
        response = await ai.models.generateContent({
          model: step.model,
          contents: {
            parts: [
              { inlineData: { data: imageBase64, mimeType } },
              { text: prompt },
            ],
          },
          config: {
            ...(step.useLowThinking
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            responseMimeType: 'application/json',
            responseSchema,
          },
        });
        break;
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err || '');
        const transient =
          msg.includes('503') ||
          msg.includes('UNAVAILABLE') ||
          msg.includes('high demand') ||
          msg.includes('429') ||
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('404') ||
          msg.includes('NOT_FOUND');
        if (!transient) throw err;
      }
    }

    if (!response) throw lastError;

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      isReceipt?: boolean;
      detectedAmountEgp?: number;
      detectedRecipient?: string;
      transactionRef?: string;
      recipientLooksWrong?: boolean;
      reason?: string;
    };

    const detectedAmount = Number(parsed.detectedAmountEgp) || 0;
    const amountOk = expectedAmountEgp <= 0 || detectedAmount >= expectedAmountEgp * 0.95;
    const recipientOk = !hasRealExpectedPhone || !parsed.recipientLooksWrong;
    const verified = Boolean(parsed.isReceipt && amountOk && recipientOk);

    let reason = String(parsed.reason || '').trim();
    if (!verified) {
      if (!parsed.isReceipt) {
        reason =
          reason ||
          (lang === 'ar'
            ? 'الصورة المرفوعة لا تظهر رسالة تأكيد تحويل فودافون كاش واضحة.'
            : 'The uploaded image does not appear to be a completed Vodafone Cash transfer receipt.');
      } else if (!amountOk) {
        reason =
          lang === 'ar'
            ? `المبلغ الظاهر في الإيصال (${detectedAmount} ج.م) أقل من المطلوب (${expectedAmountEgp} ج.م).`
            : `Detected amount (${detectedAmount} EGP) is less than required (${expectedAmountEgp} EGP).`;
      } else if (!recipientOk) {
        reason =
          lang === 'ar'
            ? `رقم المحفظة المستلمة في الإيصال غير مطابق لرقم فودافون كاش (${normalizedExpectedPhone}).`
            : `Recipient wallet number in the receipt does not match ${normalizedExpectedPhone}.`;
      }
    } else if (!reason) {
      reason =
        lang === 'ar'
          ? 'تم التحقق من صورة رسالة الدفع بنجاح! التحميل مفتوح لك الآن.'
          : 'Payment receipt verified! Your download is now unlocked.';
    }

    return res.status(200).json({
      verified,
      detectedAmountEgp: detectedAmount,
      detectedRecipient: String(parsed.detectedRecipient || '').trim().slice(0, 60),
      transactionRef: String(parsed.transactionRef || '').trim().slice(0, 80),
      reason,
    });
  } catch (error) {
    console.error('Vercel AI verify-payment-receipt error:', error);
    const friendly = formatFriendlyError(error);
    return res.status(friendly.status).json({ error: friendly.message });
  }
}
