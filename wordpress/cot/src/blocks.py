"""Simple HTML -> Gutenberg blocks, for the article of the tool pages."""
import re
def split(h):
    """top-level elements of a flat article"""
    out=[]; i=0
    pat=re.compile(r'<(p|h2|h3|ul|ol|table|figure|nav|div|pre)\b')
    while True:
        m=pat.search(h,i)
        if not m: break
        t=m[1]; d=0; j=m.start()
        for k in re.finditer(r'<(/?)%s\b[^>]*>'%t,h[j:]):
            d+=-1 if k[1] else 1
            if d==0: end=j+k.end(); break
        out.append((t,h[j:end])); i=end
    return out
def cls(tag):
    m=re.match(r'<\w+[^>]*?class="([^"]+)"',tag); return m[1] if m else ''
def to_blocks(h):
    o=[]
    for t,x in split(h):
        c=cls(x)
        if t=='p':
            a=' {"className":"%s"}'%c if c else ''
            o.append(f'<!-- wp:paragraph{a} -->\n{x}\n<!-- /wp:paragraph -->')
        elif t in('h2','h3'):
            i=re.match(r'<h\d id="([^"]+)"',x); inner=re.sub(r'^<h\d[^>]*>|</h\d>$','',x); a=[]
            if t=='h3': a.append('"level":3')
            at=' {'+','.join(a)+'}' if a else ''
            o.append(f'<!-- wp:heading{at} -->\n<{t} class="wp-block-heading"'+(f' id="{i[1]}"' if i else '')+f'>{inner}</{t}>\n<!-- /wp:heading -->')
        elif t in('ul','ol'):
            li=re.findall(r'<li>(.*?)</li>',x,flags=re.S); a=[]
            if t=='ol': a.append('"ordered":true')
            if c: a.append('"className":"%s"'%c)
            at=' {'+','.join(a)+'}' if a else ''
            body='\n\n'.join(f'<!-- wp:list-item -->\n<li>{l}</li>\n<!-- /wp:list-item -->' for l in li)
            o.append(f'<!-- wp:list{at} -->\n<{t} class="wp-block-list{" "+c if c else ""}">{body}</{t}>\n<!-- /wp:list -->')
        elif t=='table':
            o.append('<!-- wp:table {"hasFixedLayout":false} -->\n<figure class="wp-block-table">'+x+'</figure>\n<!-- /wp:table -->')
        elif t=='figure':
            i=re.search(r'wp-image-(\d+)',x)
            o.append('<!-- wp:image {"id":%s,"sizeSlug":"full","linkDestination":"none"} -->\n%s\n<!-- /wp:image -->'%(i[1] if i else 0,x))
        else: o.append(f'<!-- wp:html -->\n{x}\n<!-- /wp:html -->')
    return '\n\n'.join(o)
def group(h,c): return '<!-- wp:group {"className":"%s","layout":{"type":"default"}} -->\n<div class="wp-block-group %s">%s</div>\n<!-- /wp:group -->'%(c,c,to_blocks(h))
def image(url,i,w,hh,alt,cap):
    return f'<figure class="wp-block-image size-full"><img src="{url}" alt="{alt}" class="wp-image-{i}"/><figcaption class="wp-element-caption">{cap}</figcaption></figure>'
