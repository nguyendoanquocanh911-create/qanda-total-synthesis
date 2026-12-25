/**
 * Kho dữ liệu Total Synthesis cá nhân.
 * Bài mẫu đã được kiểm định (peer-reviewed):
 * (-)-Oseltamivir — Ishikawa, H.; Suzuki, T.; Hayashi, Y. Angew. Chem. Int. Ed. 2009, 48, 1300–1303.
 * DOI: 10.1002/anie.200804883
 */
window.SYNTHESIS_ARCHIVE = [
  {
    id: "oseltamivir-hayashi-2009",
    name: "(-)-Oseltamivir (Tamiflu)",
    formula: "C16H28N2O4",
    molecularWeight: "312.41 g/mol",
    naturalProductClass: "Antiviral / Cyclohexene",
    authors: "Hayato Ishikawa, Takaki Suzuki, Yujiro Hayashi",
    affiliation: "Tokyo University of Science",
    year: 2009,
    journal: "Angew. Chem. Int. Ed. 2009, 48, 1300–1303",
    doi: "10.1002/anie.200804883",
    smiles: "CCC(CC)O[C@@H]1C=C(C[C@@H]([C@H]1NC(=O)C)N)C(=O)OCC",
    overallSteps: 9,
    overallYield: "~60% (3 one-pot)",
    startingMaterial: "2-(Pentan-3-yloxy)acetaldehyde + (E)-tert-Butyl 4-nitrobut-2-enoate (hoặc nitroalkene tương ứng)",
    status: "Landmark",
    highlight:
      "Tuyến tổng hợp kinh điển theo chiến lược Pot-economy: toàn bộ 9 bước phản ứng được gộp thành chỉ 3 quy trình one-pot liên tiếp, chỉ cần sắc ký cột 1 lần ở cuối quy trình, đạt hiệu suất tổng ~60% và 96% ee.",
    tags: [
      "Organocatalysis",
      "Michael Addition",
      "Domino Reaction",
      "HWE Olefination",
      "Curtius Rearrangement",
      "One-Pot"
    ],
    retrosynthesis: {
      summary:
        "Ngắt mạch dựa trên nguyên lý Pot-economy: (1) Dùng khử nitro (Zn/TMSCl) và phản ứng tách retro-Michael mở khóa nối đôi cyclohexene ở cuối tuyến; (2) Chuyển hóa nhóm acid/ester thành nhóm -NHAc bằng chuyển vị Curtius bảo toàn cấu hình; (3) Đóng vòng cyclohexene trực tiếp từ tiền chất mạch hở qua chuỗi Domino Michael / HWE nội phân tử và thiết lập tâm bất đối ban đầu bằng xúc tác hữu cơ diphenylprolinol silyl ether.",
      disconnections: [
        {
          bond: "C3–NHAc & C5–NH2",
          strategy: "Curtius Rearrangement & Nitro Reduction",
          fragments: "Chuyển vị Curtius qua acyl azide (bảo toàn lập thể C3) + khử -NO2 bằng Zn/TMSCl (C5)"
        },
        {
          bond: "C1=C6 & C2–C3 (Khung Cyclohexene)",
          strategy: "Domino Michael / Intramolecular HWE + Thiol Protection",
          fragments: "γ-Nitroaldehyde bất đối + Vinylphosphonate; bảo vệ tạm nối đôi bằng p-MePhSH để epimer hóa C5"
        },
        {
          bond: "C4–C5 (Tạo 2 tâm bất đối đầu tiên)",
          strategy: "Asymmetric Organocatalytic Michael Addition",
          fragments: "α-Alkoxyaldehyde + Nitroalkene với xúc tác Jørgensen–Hayashi (96% ee)"
        }
      ]
    },
    steps: [
      {
        step: 1,
        title: "One-Pot 1 (Phần A): Cộng Michael bất đối xứng xúc tác hữu cơ",
        reactionType: "Organocatalysis",
        isKeyStep: true,
        substrate: "2-(Pentan-3-yloxy)acetaldehyde + Nitroalkene",
        product: "γ-Nitroaldehyde bất đối",
        reagents: "Diarylprolinol silyl ether cat., ClCH2CO2H",
        conditions: "0 °C → rt",
        yield: "Định lượng (One-pot 1)",
        selectivity: "98:2 er (96% ee)",
        note: "Thiết lập hai tâm lập thể C4–C5 ban đầu thông qua cơ chế enamine chặn mặt không gian bằng xúc tác Jørgensen–Hayashi."
      },
      {
        step: 2,
        title: "One-Pot 1 (Phần B): Domino Michael / Horner–Wadsworth–Emmons",
        reactionType: "Domino Reaction",
        isKeyStep: true,
        substrate: "γ-Nitroaldehyde bất đối + Diethyl vinylphosphonate",
        product: "Cyclohexene nitro tert-butyl ester",
        reagents: "K2CO3 (hoặc base vô cơ), EtOH / CH2Cl2",
        conditions: "One-pot tiếp nối bước 1, 0 °C → rt",
        yield: "One-pot 1",
        selectivity: "Đóng vòng 6 cạnh chọn lọc",
        note: "Phản ứng cộng Michael vào vinylphosphonate sinh ra carbanion nội phân tử, lập tức đóng vòng qua HWE tạo liên kết đôi C1=C6."
      },
      {
        step: 3,
        title: "One-Pot 1 (Phần C): Cộng Thiol-Michael & Epimer hóa tâm C5",
        reactionType: "Michael Addition",
        isKeyStep: false,
        substrate: "Cyclohexene nitro ester",
        product: "Nitro-thioether tert-butyl ester (đồng phân mong muốn)",
        reagents: "p-MePhSH (4-methylthiophenol), K2CO3",
        conditions: "EtOH / CH2Cl2, -15 °C",
        yield: "Kết thúc One-pot 1",
        selectivity: "Đồng phân hóa tâm C-NO2 về cấu hình bền nhiệt động",
        note: "Cộng p-MePhSH vừa bảo vệ tạm nối đôi nhạy cảm vừa giúp epimer hóa hoàn toàn về đồng phân trans-anti mong muốn."
      },
      {
        step: 4,
        title: "One-Pot 2: Thủy phân Ester & Chuyển vị Curtius tạo Acetamide",
        reactionType: "Curtius Rearrangement",
        isKeyStep: true,
        substrate: "Nitro-thioether tert-butyl ester",
        product: "Nitro-thioether acetamide",
        reagents: "1) TFA; 2) (COCl)2, DMF; 3) NaN3; 4) Ac2O / AcOH, Δ",
        conditions: "1) rt; 2) 0 °C → rt; 3) 0 °C; 4) đun nóng",
        yield: "One-pot 2",
        selectivity: "Bảo toàn cấu hình 100% tại C3",
        note: "Chuyển nhóm -CO2tBu thành -NHAc qua acyl chloride → acyl azide → isocyanate → bẫy bằng Ac2O/AcOH mà không làm racemic hóa."
      },
      {
        step: 5,
        title: "One-Pot 3: Khử Nitro (Zn/HCl) & Tách Thiol (Retro-Michael)",
        reactionType: "Reduction / Elimination",
        isKeyStep: false,
        substrate: "Nitro-thioether acetamide",
        product: "(-)-Oseltamivir",
        reagents: "1) Zn dust, TMSCl; 2) NH3 (khí), K2CO3",
        conditions: "1) EtOH, 70 °C; 2) 0 °C → rt",
        yield: "~60% tổng toàn tuyến (qua 3 one-pot)",
        selectivity: "Đơn đồng phân quang học (-)-Oseltamivir",
        note: "TMSCl + EtOH sinh HCl in situ để Zn khử -NO2 thành -NH2; sau đó NH3 tạo phức Zn(II)-NH3 thúc đẩy tách retro-Michael giải phóng p-MePhSH, trả lại nối đôi của Tamiflu."
      }
    ],
    personalNotes: [
      "Bài báo gốc: H. Ishikawa, T. Suzuki, Y. Hayashi, Angew. Chem. Int. Ed. 2009, 48, 1300–1303 (DOI: 10.1002/anie.200804883).",
      "Điểm đặc sắc nhất: Khái niệm 'Pot-economy' — gộp toàn bộ tuyến tổng hợp vào 3 bình phản ứng (one-pot) và chỉ chạy sắc ký cột duy nhất 1 lần ở cuối tuyến, đạt hiệu suất tổng ~60%.",
      "Mẹo dùng p-MePhSH làm nhóm bảo vệ thuận nghịch cho α,β-unsaturated ester rồi nhả ra bằng phức Zn(II)/NH3 rất đáng nhớ."
    ],
    references: [
      {
        label: "Ishikawa, H.; Suzuki, T.; Hayashi, Y. Angew. Chem. Int. Ed. 2009, 48, 1300–1303",
        url: "https://doi.org/10.1002/anie.200804883"
      },
      {
        label: "PubChem: Oseltamivir (CID 65028)",
        url: "https://pubchem.ncbi.nlm.nih.gov/compound/65028"
      }
    ]
  }
];
