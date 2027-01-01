// Offline colour transfer for sRGB images. Each source gets its own colour-only
// transform. A sampled pair constrains a colour, never crops or masks the image.
using System;
using System.IO;
using System.Drawing;
using System.Drawing.Imaging;
using System.Drawing.Drawing2D;
using System.Collections.Generic;
using System.Globalization;
using System.Runtime.InteropServices;
using System.Text;

namespace MjColor
{
    // OKLab, D65. Equations: https://bottosson.github.io/posts/oklab/
    struct Lab
    {
        public double L, A, B;
        public Lab(double l, double a, double b) { L=l; A=a; B=b; }
        public static Lab operator +(Lab x, Lab y) { return new Lab(x.L+y.L,x.A+y.A,x.B+y.B); }
        public static Lab operator -(Lab x, Lab y) { return new Lab(x.L-y.L,x.A-y.A,x.B-y.B); }
        public static Lab operator *(Lab x, double s) { return new Lab(x.L*s,x.A*s,x.B*s); }
        public static double Clamp(double v) { return Math.Max(0, Math.Min(1,v)); }
        static double Decode(double c) { return c<=.04045 ? c/12.92 : Math.Pow((c+.055)/1.055,2.4); }
        static double Encode(double c) { return c<=.0031308 ? 12.92*c : 1.055*Math.Pow(c,1/2.4)-.055; }
        static double Cube(double v) { return v*v*v; }

        public static Lab FromRgb(double red, double green, double blue)
        {
            double r=Decode(red), g=Decode(green), b=Decode(blue);
            double l=Math.Pow(.4122214708*r+.5363325363*g+.0514459929*b,1.0/3);
            double m=Math.Pow(.2119034982*r+.6806995451*g+.1073969566*b,1.0/3);
            double s=Math.Pow(.0883024619*r+.2817188376*g+.6299787005*b,1.0/3);
            return new Lab(.2104542553*l+.793617785*m-.0040720468*s,
                1.9779984951*l-2.428592205*m+.4505937099*s,
                .0259040371*l+.7827717662*m-.808675766*s);
        }
        public void ToRgb(out double r,out double g,out double b)
        {
            // Compress chroma at the gamut boundary, keeping lightness and hue.
            double lo=0,hi=1,scale=1;
            for(int step=0;;step++) {
                double l=Cube(L+scale*(.3963377774*A+.2158037573*B));
                double m=Cube(L-scale*(.1055613458*A+.0638541728*B));
                double s=Cube(L-scale*(.0894841775*A+1.291485548*B));
                r=4.0767416621*l-3.3077115913*m+.2309699292*s;
                g=-1.2684380046*l+2.6097574011*m-.3413193965*s;
                b=-.0041960863*l-.7034186147*m+1.707614701*s;
                bool ok=r>=-1e-6 && g>=-1e-6 && b>=-1e-6 && r<=1.000001 && g<=1.000001 && b<=1.000001;
                if ((ok && step==0) || step==11) break;
                if (ok) lo=scale; else hi=scale;
                scale=step==10 ? lo : (lo+hi)*.5;
            }
            r=Clamp(Encode(r)); g=Clamp(Encode(g)); b=Clamp(Encode(b));
        }
        public string Hex() {
            double r,g,b; ToRgb(out r,out g,out b);
            return String.Format("#{0:X2}{1:X2}{2:X2}", (int)Math.Round(r*255),(int)Math.Round(g*255),(int)Math.Round(b*255));
        }
    }

    sealed class Frame : IDisposable
    {
        public readonly Bitmap Image;
        public readonly int Width, Height;
        public readonly byte[] Pixels;
        public Frame(string path) {
            using (var b=new Bitmap(path,true)) {
                if (b.RawFormat.Guid!=ImageFormat.Png.Guid && b.RawFormat.Guid!=ImageFormat.Jpeg.Guid)
                    throw new ArgumentException("Use a still PNG or JPEG: "+path);
                const int orient=0x112;
                if (Array.IndexOf(b.PropertyIdList,orient)>=0) {
                    int idx=b.GetPropertyItem(orient).Value[0];
                    var dirs=new[]{ RotateFlipType.RotateNoneFlipNone,RotateFlipType.RotateNoneFlipNone,
                        RotateFlipType.RotateNoneFlipX,RotateFlipType.Rotate180FlipNone,RotateFlipType.Rotate180FlipX,
                        RotateFlipType.Rotate90FlipX,RotateFlipType.Rotate90FlipNone,RotateFlipType.Rotate270FlipX,RotateFlipType.Rotate270FlipNone };
                    if(idx<dirs.Length) b.RotateFlip(dirs[idx]);
                }
                Width=b.Width; Height=b.Height;
                Pixels=new byte[checked(Width*Height*4)];
                Copy(b,false);
            }
            Image=new Bitmap(Width,Height,PixelFormat.Format32bppArgb);
            Copy(Image,true);
        }
        void Copy(Bitmap b,bool write) {
            var data=b.LockBits(new Rectangle(0,0,Width,Height),write ? ImageLockMode.WriteOnly : ImageLockMode.ReadOnly,PixelFormat.Format32bppArgb);
            try {
                for(int y=0;y<Height;y++) {
                    var row=IntPtr.Add(data.Scan0,data.Stride*y);
                    if(write) Marshal.Copy(Pixels,y*Width*4,row,Width*4);
                    else Marshal.Copy(row,Pixels,y*Width*4,Width*4);
                }
            } finally {b.UnlockBits(data);}
        }
        public void CommitPixels(){Copy(Image,true);}
        public void Dispose(){Image.Dispose();}
        public Lab Sample(int i) {return Lab.FromRgb(Pixels[i+2]/255.0,Pixels[i+1]/255.0,Pixels[i]/255.0);}
        // Increase sampling density if the initial grid missed all visible pixels.
        public IEnumerable<int> Visible(int x0,int y0,int x1,int y1,int budget) {
            int step=Math.Max(1,(int)Math.Sqrt((double)(x1-x0)*(y1-y0)/budget));
            for(;;step=Math.Max(1,step/2)){
                bool found=false;
                for(int y=Math.Min(y0+step/2,y1-1);y<y1;y+=step)
                for(int x=Math.Min(x0+step/2,x1-1);x<x1;x+=step) {
                    int offset=(y*Width+x)*4;
                    if(Pixels[offset+3]==0)continue;
                    found=true;
                    yield return offset;
                }
                if(found || step==1)yield break;
            }
        }
        public Lab Patch(double[] box) {
            int x0=(int)(box[0]*Width),y0=(int)(box[1]*Height);
            int x1=(int)Math.Ceiling(box[2]*Width),y1=(int)Math.Ceiling(box[3]*Height);
            var ls=new List<double>(); var aa=new List<double>(); var bb=new List<double>();
            foreach(int i in Visible(x0,y0,x1,y1,4096)) {
                Lab c=Sample(i);
                ls.Add(c.L);aa.Add(c.A);bb.Add(c.B);
            }
            if(ls.Count==0) throw new ArgumentException("Sample patch is transparent. Select a visible area.");
            ls.Sort();aa.Sort();bb.Sort();
            int j=ls.Count/2;
            return new Lab(ls[j],aa[j],bb[j]);
        }
    }

    // A compact palette allows per-colour matching without comparing pixels by
    // position. The sampling grid is independent for each input resolution.
    sealed class Profile
    {
        class Bin {public Lab Center; public double Mass;}
        readonly List<Bin> bins=new List<Bin>();
        public readonly double[] Quantiles;
        static readonly double[] Stops={.02,.10,.25,.50,.75,.90,.98};
        public Profile(Frame f) {
            var hist=new double[1024];
            var map=new Dictionary<int,Bin>();
            double total=0;
            foreach(int i in f.Visible(0,0,f.Width,f.Height,70000)) {
                double w=f.Pixels[i+3]/255.0;
                Lab c=f.Sample(i);
                hist[(int)Math.Round(Lab.Clamp(c.L)*1023)]+=w; total+=w;
                int key=((int)(c.L*24)*64+(int)((c.A+.5)*40))*64+(int)((c.B+.5)*40);
                Bin bin;
                if(!map.TryGetValue(key,out bin)) {
                    bin=new Bin();map.Add(key,bin);bins.Add(bin);
                }
                bin.Mass+=w;bin.Center+=c*w;
            }
            if(total==0) throw new ArgumentException("No visible pixels available for matching.");
            foreach(Bin bin in bins) {
                bin.Center*=1/bin.Mass;
                // Temper dominant colours such as a large seamless backdrop.
                bin.Mass=Math.Pow(bin.Mass/total,.75);
            }
            Quantiles=new double[Stops.Length];
            int k=0;double cumulative=0;
            for(int j=0;j<hist.Length && k<Stops.Length;j++){
                cumulative+=hist[j];
                while(k<Stops.Length && cumulative>=total*Stops[k]) Quantiles[k++]=j/1023.0;
            }
        }
        public Lab Neighbourhood(Lab c) {
            Lab sum=new Lab();double mass=0;
            foreach(Bin bin in bins) {
                Lab d=c-bin.Center;
                double distance=d.L*d.L/0.018+(d.A*d.A+d.B*d.B)/0.0036;
                // Small long tail keeps the transform defined for disjoint palettes.
                double w=bin.Mass*(Math.Exp(-.5*distance)+.00006/(1+distance));
                sum+=bin.Center*w;mass+=w;
            }
            return sum*(1/mass);
        }
    }

    sealed class Pair
    {
        public double[] Source;
        public Lab Goal;
        static double[] Box(string text) {
            string[] fields=text.Split(',');
            if(fields.Length!=4)throw new ArgumentException("Expected x0,y0,x1,y1 in each box.");
            var box=new double[4];
            for(int i=0;i<4;i++){
                box[i]=Double.Parse(fields[i],CultureInfo.InvariantCulture);
                if(!(box[i]>=0 && box[i]<=1)) throw new ArgumentOutOfRangeException("Coordinates must be in [0,1].");
            }
            if(box[0]>=box[2] || box[1]>=box[3]) throw new ArgumentException("Patch needs positive width and height.");
            return box;
        }
        public static Pair[] Parse(string pairs,Frame reference) {
            if(String.IsNullOrWhiteSpace(pairs))return new Pair[0];
            var parsed=new List<Pair>();
            foreach(string row in pairs.Split(';')) {
                string[] p=row.Split('=');
                if(p.Length!=2) throw new ArgumentException("Expected sourceBox=referenceBox. Separate pairs with semicolons.");
                parsed.Add(new Pair{Source=Box(p[0]),Goal=reference.Patch(Box(p[1]))});
            }
            return parsed.ToArray();
        }
    }

    sealed class MatchLut
    {
        const int N=33, Max=N-1;
        readonly double[] table=new double[3*N*N*N];
        readonly Profile src,dst;
        readonly double strength,protect;
        const int Levels=1024;
        readonly double[] toneOffsets=new double[Levels+1];
        readonly Lab[] anchors,residuals;
        public readonly List<string> Warnings=new List<string>();

        static double Smooth(double start,double end,double v) {
            double u=Lab.Clamp((v-start)/(end-start));
            return u*u*(3-2*u);
        }
        static double Norm2(Lab d) {return d.A*d.A+d.B*d.B+d.L*d.L;}
        static double Limit(double v,double max) {return Math.Max(-max,Math.Min(max,v));}
        static double Fade(double l) {return Smooth(0,.135,l)*(1-Smooth(.88,1,l));}
        void BuildToneCurve(double tone) {
            // Smooth shifts from matching percentiles. Limit the drop in offset
            // per step in both directions so L + offset has slope >= 0.35.
            const double drop=.65/Levels;
            var upper=new double[Levels+1];
            for(int k=0;k<=Levels;k++){
                double l=k/(double)Levels,sum=0,total=0;
                for(int i=0;i<src.Quantiles.Length;i++){
                    double a=src.Quantiles[i],d=(l-a)/.135;
                    double w=Math.Exp(-.5*d*d);
                    sum+=Limit(dst.Quantiles[i]-a,.15)*w;total+=w;
                }
                double shift=tone*Fade(l)*sum/total;
                toneOffsets[k]=Math.Max(-drop*k,Math.Min(drop*(Levels-k),shift));
                upper[k]=k==0 ? 0 : Math.Max(toneOffsets[k],upper[k-1]-drop);
            }
            for(int k=Levels-1;k>=0;k--)
                toneOffsets[k]=Math.Min(toneOffsets[k],toneOffsets[k+1]+drop);
            for(int k=0;k<=Levels;k++)toneOffsets[k]=(toneOffsets[k]+upper[k])*.5;
        }
        double ToneShift(double l) {
            double pos=Lab.Clamp(l)*Levels;
            int i=Math.Min((int)pos,Levels-1);
            return toneOffsets[i]+(toneOffsets[i+1]-toneOffsets[i])*(pos-i);
        }
        Lab Auto(Lab x) {
            Lab from=src.Neighbourhood(x);
            Lab offset=dst.Neighbourhood(x)-from;
            double length=Math.Sqrt(offset.A*offset.A+offset.B*offset.B);
            double chroma=Math.Sqrt(x.A*x.A+x.B*x.B);
            // Warm, mid-light colours get soft protection. No face segmentation.
            double angle=Math.Atan2(x.B,x.A);
            double skin=Smooth(.10,.42,angle)*(1-Smooth(1.14,1.52,angle))*
                Smooth(.018,.055,chroma)*(1-Smooth(.16,.24,chroma))*Smooth(.15,.4,x.L);
            double weight=Fade(x.L)*(1-protect*skin)*Math.Min(1,.115/Math.Max(1e-9,length));
            return new Lab(ToneShift(x.L),offset.A*weight,offset.B*weight);
        }
        Lab Shift(Lab x) {
            Lab d=Auto(x),sum=new Lab();
            double total=0;
            for(int i=0;i<anchors.Length;i++) {
                Lab gap=x-anchors[i];
                double dist2=gap.L*gap.L/.0081+(gap.A*gap.A+gap.B*gap.B)/.0016;
                double w=Math.Exp(-.5*dist2)/(dist2+.025);
                sum+=residuals[i]*w;total+=w;
            }
            if(total>0)d+=sum*(Fade(x.L)/(total+.32));
            return x+d*strength;
        }
        public MatchLut(Profile src, Profile dst, Lab[] anchors, Pair[] pairs,
                        double strength,double tone,double protect) {
            this.src=src;this.dst=dst;this.strength=strength;this.protect=protect;
            BuildToneCurve(tone);
            this.anchors=anchors;residuals=new Lab[anchors.Length];
            for(int i=0;i<anchors.Length;i++) {
                Lab diff=pairs[i].Goal-anchors[i];
                diff.L=Limit(diff.L,.18)*tone;
                residuals[i]=diff-Auto(anchors[i]);
                for(int j=0;j<i;j++)
                    if(Norm2(anchors[i]-anchors[j])<.000625 && Norm2(pairs[i].Goal-pairs[j].Goal)>.0064)
                        Warnings.Add(String.Format("Pairs {0} and {1} request different targets for similar colours. Use separate masks.",j+1,i+1));
            }
            int p=0;
            // Red varies fastest, as in an IRIDAS .cube.
            for(int b=0;b<N;b++)for(int g=0;g<N;g++)for(int r=0;r<N;r++){
                double rv=r/(double)Max,gv=g/(double)Max,bv=b/(double)Max;
                if(strength>0) Shift(Lab.FromRgb(rv,gv,bv)).ToRgb(out rv,out gv,out bv);
                table[p++]=rv;table[p++]=gv;table[p++]=bv;
            }
        }
        public void Write(Stream stream) {
            using(var sw=new StreamWriter(stream,Encoding.ASCII,65536,true)){
                sw.WriteLine("TITLE \"MJ color match - sRGB\"");
                sw.WriteLine("LUT_3D_SIZE "+N);
                sw.WriteLine("DOMAIN_MIN 0.0 0.0 0.0");
                sw.WriteLine("DOMAIN_MAX 1.0 1.0 1.0");
                for(int i=0;i<table.Length;i+=3)
                    sw.WriteLine(String.Format(CultureInfo.InvariantCulture,"{0:F7} {1:F7} {2:F7}",table[i],table[i+1],table[i+2]));
            }
        }
        // Use the same cube as the exported LUT. Interpolate in sRGB, not on
        // separate images, so opacity and pixel coordinates are left untouched.
        public void Apply(byte[] pixels) {
            int[] cell=new int[256];double[] frac=new double[256];
            for(int i=0;i<256;i++){
                double pos=i*Max/255.0;
                cell[i]=Math.Min(Max-1,(int)pos);frac[i]=pos-cell[i];
            }
            const int Y=3*N,Z=Y*N;
            for(int i=0;i<pixels.Length;i+=4) {
                if(pixels[i+3]==0)continue;
                int b=pixels[i],g=pixels[i+1],r=pixels[i+2];
                int baseIndex=3*cell[r]+Y*cell[g]+Z*cell[b];
                double u=frac[r],v=frac[g],w=frac[b];
                for(int c=0;c<3;c++){
                    int j=baseIndex+c;
                    double a=(table[j]*(1-u)+table[j+3]*u)*(1-v)+(table[j+Y]*(1-u)+table[j+Y+3]*u)*v;
                    j+=Z;
                    double d=(table[j]*(1-u)+table[j+3]*u)*(1-v)+(table[j+Y]*(1-u)+table[j+Y+3]*u)*v;
                    pixels[i+2-c]=(byte)Math.Round(255*(a*(1-w)+d*w));
                }
            }
        }
    }

    public sealed class Result {
        public string Source,Reference,Output,Preview,Lut;
        public int Width,Height;
        public string[] Patches,Warnings;
    }

    public sealed class Matcher : IDisposable
    {
        readonly string path;
        readonly Frame reference;
        readonly Profile target;
        readonly Pair[] pairs;
        readonly double strength,tone,protect;
        public Matcher(string path,double strength,double tone,double protect,string pairText) {
            this.path=path;this.strength=strength;this.tone=tone;this.protect=protect;
            reference=new Frame(path);
            try{
                target=new Profile(reference);
                pairs=Pair.Parse(pairText,reference);
            }catch{reference.Dispose();throw;}
        }
        public void Dispose(){reference.Dispose();}

        static void DrawPanel(Bitmap sheet,Bitmap image,string label,int index,bool wide) {
            int x=wide ? 0 : index*480,y=wide ? index*540 : 0;
            int width=wide ? 960 : 480,height=wide ? 540 : 720;
            double scale=Math.Min((width-24.0)/image.Width,(height-50.0)/image.Height);
            int w=Math.Max(1,(int)Math.Round(scale*image.Width)),h=Math.Max(1,(int)Math.Round(scale*image.Height));
            using(Graphics g=Graphics.FromImage(sheet))
            using(var font=new Font("Segoe UI",11,FontStyle.Bold)){
                g.InterpolationMode=InterpolationMode.HighQualityBicubic;
                g.DrawString(label,font,Brushes.White,x+12,y+8);
                g.DrawImage(image,x+(width-w)/2,y+35+(height-48-h)/2,w,h);
            }
        }
        static void Publish(string file,Action<Stream> write) {
            string tmp=Path.Combine(Path.GetDirectoryName(file),Guid.NewGuid().ToString("N")+".tmp");
            var stream=new FileStream(tmp,FileMode.CreateNew,FileAccess.Write,FileShare.None);
            try {
                using(stream)write(stream);
                File.Move(tmp,file);
            }
            finally { if(File.Exists(tmp))File.Delete(tmp); }
        }
        static string AvailableStem(string dir,string file) {
            string root=Path.Combine(dir,Path.GetFileNameWithoutExtension(file)+"_matched");
            for(int i=1;;i++){
                string stem=i==1 ? root : root+"_"+i;
                if(!Array.Exists(new[]{stem+".png",stem+"_preview.png",stem+".cube"},
                    p=>File.Exists(p) || Directory.Exists(p)))return stem;
            }
        }
        public Result Process(string input,string dir,bool preview,bool export) {
            using(var src=new Frame(input)){
                var anchors=Array.ConvertAll(pairs,p=>src.Patch(p.Source));
                var lut=new MatchLut(new Profile(src),target,anchors,pairs,strength,tone,protect);
                string stem=AvailableStem(dir,input);
                var result=new Result{
                    Source=input,Reference=path,Output=stem+".png",Width=src.Width,Height=src.Height,
                    Preview=preview ? stem+"_preview.png":null,Lut=export ? stem+".cube":null,
                    Patches=new string[pairs.Length],Warnings=lut.Warnings.ToArray()
                };
                bool wide=src.Width>src.Height*1.25;
                using(Bitmap sheet=preview ? new Bitmap(wide?960:1440,wide?1620:720):null){
                    if(preview){
                        using(Graphics g=Graphics.FromImage(sheet)) g.Clear(Color.FromArgb(32,32,32));
                        DrawPanel(sheet,reference.Image,"01    REFERENCE",0,wide);
                        DrawPanel(sheet,src.Image,"02    ORIGINAL",1,wide);
                    }
                    lut.Apply(src.Pixels);
                    src.CommitPixels();
                    for(int i=0;i<pairs.Length;i++){
                        Lab now=src.Patch(pairs[i].Source);
                        result.Patches[i]=String.Format("{0}: {1} -> {2} (ref {3})",i+1,anchors[i].Hex(),now.Hex(),pairs[i].Goal.Hex());
                    }
                    Publish(result.Output,s=>src.Image.Save(s,ImageFormat.Png));
                    var saved=new List<string>{result.Output};
                    try {
                        if(preview){
                            DrawPanel(sheet,src.Image,"03    MATCHED",2,wide);
                            Publish(result.Preview,s=>sheet.Save(s,ImageFormat.Png));
                            saved.Add(result.Preview);
                        }
                        if(export)Publish(result.Lut,lut.Write);
                    } catch(Exception error) {
                        throw new IOException(error.Message+" Already saved: "+String.Join(", ",saved));
                    }
                    return result;
                }
            }
        }
    }
}
