from PIL import Image
im = Image.open('/downloads/131788-a9e27b6f-4cbfc304.jpg').convert('RGB')
w, h = im.size
print('size', w, h)
rows = []
for y in range(500, 1600, 3):
    sat = 0
    for x in range(60, 1020, 6):
        r, g, b = im.getpixel((x, y))
        mx, mn = max(r, g, b), min(r, g, b)
        if mx > 45 and mx - mn > 35:
            sat += 1
    if sat > 20:
        rows.append((y, sat))
print('rows', rows[:4], '...', rows[-4:] if rows else None)
if rows:
    y = rows[len(rows)//2][0]
    print('sampling y =', y)
    x = 40
    while x < 1040:
        r, g, b = im.getpixel((x, y))
        print(x, '#%02x%02x%02x' % (r, g, b))
        x += 20
