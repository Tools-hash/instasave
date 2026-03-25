// api/instagram.js
// Instagram downloader PURE scraping - tanpa API key, tanpa bayar

export default async function handler(req, res) {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method === 'GET') {
    const fileUrl = req.query.url;
    if (fileUrl) {
      return handleDownload(fileUrl, res);
    }
    return res.status(400).json({ error: 'URL parameter required' });
  }

  if (req.method === 'POST') {
    const { url } = req.body || {};
    if (!url) {
      return res.status(400).json({ error: 'URL required' });
    }
    return handleInstagramFetch(url, res);
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

// Handle download file
async function handleDownload(fileUrl, res) {
  try {
    const response = await fetch(fileUrl);
    const buffer = await response.arrayBuffer();
    
    const contentType = response.headers.get('content-type') || 
                       (fileUrl.match(/\.mp4/) ? 'video/mp4' : 'image/jpeg');
    
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Length', response.headers.get('content-length'));
    res.setHeader('Content-Disposition', 'attachment; filename="instagram_media"');
    
    return res.status(200).send(Buffer.from(buffer));
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}

// Ekstrak shortcode dari URL
function extractShortcode(url) {
  const patterns = [
    /instagram\.com\/p\/([A-Za-z0-9_-]+)/,
    /instagram\.com\/reel\/([A-Za-z0-9_-]+)/,
    /instagram\.com\/tv\/([A-Za-z0-9_-]+)/
  ];
  
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

// Fetch Instagram data - menggunakan kombinasi layanan gratis yang STABIL
async function handleInstagramFetch(url, res) {
  const shortcode = extractShortcode(url);
  
  if (!shortcode) {
    return res.status(400).json({ error: 'Invalid Instagram URL' });
  }

  console.log(`Processing Instagram shortcode: ${shortcode}`);

  try {
    let mediaData = null;
    
    // ========== SOURCE 1: vxTwitter / FixupX (stabil, gratis) ==========
    // Layanan ini awalnya untuk Twitter tapi support Instagram juga
    try {
      const response = await fetch(`https://vx-twitter.vercel.app/api/instagram/post?url=${encodeURIComponent(url)}`, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      });
      
      if (response.ok) {
        const result = await response.json();
        if (result && result.data && result.data.url) {
          mediaData = {
            success: true,
            username: result.data.owner_username || 'instagram_user',
            caption: result.data.caption || '',
            likes: result.data.like_count || 0,
            comments: result.data.comment_count || 0,
            taken_at: Math.floor(Date.now() / 1000),
            media: [{
              url: result.data.url,
              type: result.data.url.includes('.mp4') ? 'video' : 'image',
              thumbnail: result.data.thumbnail || result.data.url
            }]
          };
        }
      }
    } catch (e) {
      console.log('vxTwitter failed:', e.message);
    }
    
    // ========== SOURCE 2: Instagram oEmbed tanpa token (limited) ==========
    // oEmbed tidak memberikan URL media, tapi bisa dapat info dasar
    if (!mediaData) {
      try {
        const oembedUrl = `https://graph.facebook.com/v18.0/instagram_oembed?url=${encodeURIComponent(url)}`;
        const response = await fetch(oembedUrl);
        // Ini hanya untuk info, tidak dapat URL media
      } catch (e) {}
    }
    
    // ========== SOURCE 3: instagramdl.hindustantimes.com (gratis, stabil) ==========
    if (!mediaData) {
      try {
        const response = await fetch(`https://instagramdl.hindustantimes.com/api?url=${encodeURIComponent(url)}`, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
          }
        });
        
        const text = await response.text();
        // Parse HTML response untuk mencari URL media
        const urlMatch = text.match(/https?:\/\/[^\s"']+\.(mp4|jpg|jpeg|png)[^\s"']*/i);
        
        if (urlMatch) {
          const mediaUrl = urlMatch[0];
          const isVideo = mediaUrl.includes('.mp4');
          
          mediaData = {
            success: true,
            username: 'instagram_user',
            caption: '',
            likes: 0,
            comments: 0,
            taken_at: Math.floor(Date.now() / 1000),
            media: [{
              url: mediaUrl,
              type: isVideo ? 'video' : 'image',
              thumbnail: mediaUrl
            }]
          };
        }
      } catch (e) {
        console.log('hindustantimes failed:', e.message);
      }
    }
    
    // ========== SOURCE 4: ssstik.io (untuk Instagram) ==========
    if (!mediaData) {
      try {
        const formData = new URLSearchParams();
        formData.append('url', url);
        
        const response = await fetch('https://ssstik.io/instagram', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
          },
          body: formData.toString()
        });
        
        const html = await response.text();
        const urlMatch = html.match(/https?:\/\/[^\s"']+\.(mp4|jpg|jpeg|png)[^\s"']*/i);
        
        if (urlMatch) {
          const mediaUrl = urlMatch[0];
          const isVideo = mediaUrl.includes('.mp4');
          
          mediaData = {
            success: true,
            username: 'instagram_user',
            caption: '',
            likes: 0,
            comments: 0,
            taken_at: Math.floor(Date.now() / 1000),
            media: [{
              url: mediaUrl,
              type: isVideo ? 'video' : 'image',
              thumbnail: mediaUrl
            }]
          };
        }
      } catch (e) {
        console.log('ssstik failed:', e.message);
      }
    }
    
    // ========== SOURCE 5: SnapInsta (alternative) ==========
    if (!mediaData) {
      try {
        const response = await fetch(`https://snapinsta.app/api/ajaxSearch?url=${encodeURIComponent(url)}`, {
          method: 'GET',
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
          }
        });
        
        const result = await response.json();
        
        if (result && result.data && result.data.length > 0) {
          const mediaList = result.data.map(item => ({
            url: item.url,
            type: item.type === 'video' ? 'video' : 'image',
            thumbnail: item.thumbnail || item.url
          }));
          
          mediaData = {
            success: true,
            username: result.username || 'instagram_user',
            caption: result.caption || '',
            likes: result.likes || 0,
            comments: result.comments || 0,
            taken_at: Math.floor(Date.now() / 1000),
            media: mediaList
          };
        }
      } catch (e) {
        console.log('snapinsta failed:', e.message);
      }
    }
    
    // ========== SOURCE 6: saveig.app (alternative) ==========
    if (!mediaData) {
      try {
        const response = await fetch('https://saveig.app/api/ajaxSearch', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
          },
          body: `q=${encodeURIComponent(url)}&t=media&lang=en`
        });
        
        const result = await response.json();
        
        if (result && result.data && result.data.length > 0) {
          const mediaList = result.data.map(item => ({
            url: item.url,
            type: item.type === 'video' ? 'video' : 'image',
            thumbnail: item.thumbnail || item.url
          }));
          
          mediaData = {
            success: true,
            username: result.username || 'instagram_user',
            caption: result.caption || '',
            likes: result.likes || 0,
            comments: result.comments || 0,
            taken_at: Math.floor(Date.now() / 1000),
            media: mediaList
          };
        }
      } catch (e) {
        console.log('saveig failed:', e.message);
      }
    }
    
    // ========== SOURCE 7: instagram-video-downloader.com ==========
    if (!mediaData) {
      try {
        const formData = new URLSearchParams();
        formData.append('url', url);
        
        const response = await fetch('https://instagram-video-downloader.com/api/ajaxSearch', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
          },
          body: formData.toString()
        });
        
        const result = await response.json();
        
        if (result && result.data && result.data.length > 0) {
          const mediaList = result.data.map(item => ({
            url: item.url,
            type: item.type === 'video' ? 'video' : 'image',
            thumbnail: item.thumbnail || item.url
          }));
          
          mediaData = {
            success: true,
            username: result.username || 'instagram_user',
            caption: result.caption || '',
            likes: result.likes || 0,
            comments: result.comments || 0,
            taken_at: Math.floor(Date.now() / 1000),
            media: mediaList
          };
        }
      } catch (e) {
        console.log('instagram-video-downloader failed:', e.message);
      }
    }
    
    // Jika semua gagal
    if (!mediaData) {
      return res.status(500).json({ 
        error: 'Tidak dapat mengambil data Instagram',
        suggestion: 'Coba lagi nanti. Instagram mungkin sedang membatasi akses ke konten ini.',
        shortcode: shortcode
      });
    }
    
    return res.status(200).json(mediaData);
    
  } catch (error) {
    console.error('Instagram fetch error:', error);
    return res.status(500).json({ 
      error: error.message,
      suggestion: 'Server error, coba lagi nanti'
    });
  }
}
