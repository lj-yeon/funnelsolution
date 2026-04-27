const { S3Client, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

const s3Client = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

const getPresignedUrl = async (req, res) => {
  try {
    const { url } = req.query;
    if (!url) {
      return res.status(400).json({ success: false, msg: 'url 파라미터가 필요합니다.' });
    }

    let bucket, key;
    try {
      const parsed = new URL(url);
      const hostname = parsed.hostname;

      if (hostname === 's3.amazonaws.com') {
        const parts = parsed.pathname.slice(1).split('/');
        bucket = parts[0];
        key = decodeURIComponent(parts.slice(1).join('/'));
      } else if (hostname.includes('.s3.')) {
        bucket = hostname.split('.s3.')[0];
        key = decodeURIComponent(parsed.pathname.slice(1));
      } else {
        return res.json({ success: true, data: { presignedUrl: url } });
      }
    } catch {
      return res.status(400).json({ success: false, msg: '유효하지 않은 URL입니다.' });
    }

    const command = new GetObjectCommand({
      Bucket: bucket || process.env.S3_BUCKET_NAME,
      Key: key,
    });

    const presignedUrl = await getSignedUrl(s3Client, command, { expiresIn: 3600 });
    return res.json({ success: true, data: { presignedUrl } });
  } catch (error) {
    console.error('Presigned URL 생성 오류:', error);
    return res.status(500).json({ success: false, msg: 'Presigned URL 생성에 실패했습니다.' });
  }
};

module.exports = { getPresignedUrl };
