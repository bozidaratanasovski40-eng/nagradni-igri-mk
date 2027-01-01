import java.util.jar.*;
import java.io.*;
import java.util.*;
import java.security.cert.*;

class VerifyBundle {
  public static void main(String[] args) throws Exception {
    try (var file = new FileInputStream(args[1]); var jar = new JarFile(args[0], true)) {
      var expected = (X509Certificate)CertificateFactory.getInstance("X.509").generateCertificate(file);
      expected.checkValidity();
      var names = new HashSet<String>();
      for (var e : Collections.list(jar.entries())) {
        String name = e.getName();
        if (!names.add(name)) throw new SecurityException("Duplicate " + name);
        if (e.isDirectory() || name.matches("(?i)META-INF/(MANIFEST[.]MF|[^/]+[.](SF|RSA|DSA|EC))")) continue;
        try (var in = jar.getInputStream(e)) { in.transferTo(OutputStream.nullOutputStream()); }
        var signers = e.getCodeSigners();
        if (signers == null || signers.length != 1 ||
            !expected.equals(signers[0].getSignerCertPath().getCertificates().getFirst()))
          throw new SecurityException("Missing or unexpected signer for " + name);
      }
      for (String required : List.of("BundleConfig.pb","base/manifest/AndroidManifest.xml","base/assets/public/index.html"))
        if (!names.contains(required) || jar.getJarEntry(required).getSize() <= 0)
          throw new SecurityException("Missing " + required);
      System.out.println("Verified AAB payload and upload certificate");
    }
  }
}
