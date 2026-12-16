import { Box } from "@mui/material";
import FileLink from "../FileLink";

// Several stored files ({ name, sha256 }), one download link a line.
// `none` is shown when the list is empty.
export default function FileLinks({ files, none = "" }) {
  if (!files || files.length === 0) return none;
  return (
    <Box component="ul" sx={{ m: 0, p: 0, listStyle: "none" }}>
      {files.map((file) => (
        <Box component="li" key={file.sha256} sx={{ mb: 0.25 }}>
          <FileLink file={file} />
        </Box>
      ))}
    </Box>
  );
}
