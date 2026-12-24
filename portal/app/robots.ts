export default function robots(){return {rules:{userAgent:'*',disallow:process.env.LOCAL_ONLY?['/']:['/api/']},sitemap:process.env.SITE_URL+'/sitemap.xml'}}
