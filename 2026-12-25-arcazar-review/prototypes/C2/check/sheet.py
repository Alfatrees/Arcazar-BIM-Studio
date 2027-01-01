import sys
from PIL import Image
pre,out,cols=sys.argv[1],sys.argv[2],int(sys.argv[3]);n=sys.argv[4].split(',')
I=[Image.open(f'pic/{pre}-{k}.png') for k in n];w=int(2000/cols);h=int(I[0].height*w/I[0].width)
S=Image.new('RGB',(cols*w+8*(cols-1),(h+8)*((len(I)+cols-1)//cols)),'red')
for i,x in enumerate(I):S.paste(x.convert('RGB').resize((w,h),Image.LANCZOS),((i%cols)*(w+8),(i//cols)*(h+8)))
S.save(f'pic/_{out}.png')
