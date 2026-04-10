import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function HelpWithWhatToSay() {
  const sections = [
    {
      title: "Order of ceremony",
      content: [
        {
          option: "Option 1:",
          text: "Lorem ipsum dolor sit amet, consectetuer adipiscing elit. Aenean commodo ligula eget dolor. Aenean massa. Cum sociis natoque penatibus et magnis dis parturient montes, nascetur ridiculus mus. Donec quam felis, ultricies nec, pellentesque eu, pretium quis, sem. Nulla consequat massa quis enim. Donec pede justo, fringilla vel, aliquet nec, vulputate eget, arcu. In enim justo, rhoncus ut, imperdiet a, venenatis vitae, justo. Nullam dictum felis eu pede mollis pretium. Integer tincidunt. Cras dapibus. Vivamus elementum semper nisi. Aenean vulputate eleifend tellus. Aenean leo ligula, porttitor eu, consequat vitae, eleifend ac, enim. Aliquam lorem ante, dapibus in, viverra quis, feugiat a, tellus. Phasellus viverra nulla ut metus varius laoreet. Quisque rutrum. Aenean imperdiet. Etiam ultricies nisi vel augue. Curabitur ullamcorper ultricies nisi. Nam eget dui. Etiam rhoncus. Maecenas tempus, tellus eget condimentum rhoncus, sem quam semper libero, sit amet adipiscing sem neque sed ipsum. Nam quam nunc, blandit vel, luctus pulvinar, hendrerit id, lorem. Maecenas nec odio et ante tincidunt tempus. Donec vitae sapien ut libero venenatis faucibus. Nullam quis ante. Etiam sit amet orci eget eros faucibus tincidunt. Duis leo. Sed fringilla mauris sit amet nibh. Donec sodales sagittis magna. Sed consequat, leo eget bibendum sodales, augue velit cursus nunc,",
        },
      ],
    },
    {
      title: "Memorial Cards",
      content: [
        {
          option: "Option 1:",
          text: "Lorem ipsum dolor sit amet, consectetuer adipiscing elit. Aenean commodo ligula eget dolor. Aenean massa. Cum sociis natoque penatibus et magnis dis parturient montes, nascetur ridiculus mus. Donec quam felis, ultricies nec, pellentesque eu, pretium quis, sem. Memorial Cards",
        },
      ],
      extra: {
        title: "Bookmarks",
        content: [
          {
            option: "Option 1:",
            text: "Lorem ipsum dolor sit amet, consectetuer adipiscing elit. Aenean commodo ligula eget dolor. Aenean massa. Cum sociis natoque penatibus et magnis dis parturient montes, nascetur ridiculus mus. Donec quam felis, ultricies nec, pellentesque eu, pretium quis, sem. Memorial Cards",
          },
        ],
      },
    },
    {
      title: "Thank you cards",
      content: [
        {
          option: "Option 1:",
          text: "Aenean vulputate eleifend tellus. Aenean leo ligula, porttitor eu, consequat vitae, eleifend ac, enim. Aliquam lorem ante, dapibus in, viverra quis, feugiat a, tellus. Phasellus viverra nulla ut metus varius laoreet. Quisque rutrum. Aenean imperdiet. Etiam ultricies nisi vel augue. Curabitur ullamcorper ultricies nisi. Nam eget dui. Etiam rhoncus. Maecenas tempus, tellus eget condimentum rhoncus, sem quam semper libero, sit amet adipiscing sem neque sed ipsum. Nam quam nunc, blandit vel, luctus pulvinar, hendrerit id, lorem. Maecenas nec odio et ante tincidunt tempus. Donec vitae sapien ut libero venenatis faucibus. Nullam quis ante. Etiam sit amet orci eget eros faucibus tincidunt. Duis leo. Sed fringilla mauris sit amet nibh. Donec sodales sagittis magna. Sed consequat, leo eget bibendum sodales, augue velit cursus nunc,",
        },
        {
          option: "Option 2:",
          text: "Aenean vulputate eleifend tellus. Aenean leo ligula, porttitor eu, consequat vitae, eleifend ac, enim. Aliquam lorem ante, dapibus in, viverra quis, feugiat a, tellus. Phasellus viverra nulla ut metus varius laoreet. Quisque rutrum. Aenean imperdiet. Etiam ultricies nisi vel augue. Curabitur ullamcorper ultricies nisi. Nam eget dui. Etiam rhoncus. Maecenas tempus, tellus eget condimentum rhoncus, sem quam semper libero, sit amet adipiscing sem neque sed ipsum. Nam quam nunc, blandit vel, luctus pulvinar, hendrerit id, lorem. Maecenas nec odio et ante tincidunt tempus. Donec vitae sapien ut libero venenatis faucibus. Nullam quis ante. Etiam sit amet orci eget eros faucibus tincidunt. Duis leo. Sed fringilla mauris sit amet nibh. Donec sodales sagittis magna. Sed consequat, leo eget bibendum sodales, augue velit cursus nunc,",
        },
      ],
    },
  ];

  return (
    <main className="min-h-screen bg-[#E8F1F8] py-12 px-4">
      <div className="container mx-auto max-w-6xl">
        {/* Back Link */}
        <Link href="/" className="inline-flex items-center gap-2 text-[#1C75BC] font-bold hover:underline mb-8 no-print">
          <ArrowLeft className="w-5 h-5" /> Back to Home
        </Link>

        {/* Logo Section */}
        <div className="flex flex-col items-center justify-center mb-12">
          <div className="relative w-64 h-32 mb-4">
            <Image 
              src="/logo.png" 
              alt="Sydney Funeral Printing" 
              fill 
              className="object-contain"
              priority
            />
          </div>
          <div className="text-center">
            <h1 className="text-[#1C75BC] text-6xl font-extrabold tracking-tight mb-6">
              Need help with <br /> what to say?
            </h1>
            <p className="text-[#1C75BC] text-lg font-bold max-w-4xl mx-auto leading-relaxed">
              Lorem ipsum dolor sit amet, consectetuer adipiscing elit. Aenean commodo ligula eget dolor. Aenean massa. Cum sociis natoque penatibus et magnis dis parturient montes, nascetur ridiculus mus.
            </p>
          </div>
        </div>

        {/* Content Columns */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-12 mt-16">
          {sections.map((section, idx) => (
            <div key={idx} className="flex flex-col space-y-8">
              {/* Main Section */}
              <div className="space-y-4">
                <h2 className="text-[#1C75BC] text-2xl font-bold border-b-2 border-[#1C75BC]/20 pb-2">
                  {section.title}
                </h2>
                {section.content.map((opt, oIdx) => (
                  <div key={oIdx} className="space-y-2">
                    <p className="text-[#1C75BC] font-bold text-sm uppercase tracking-wide">
                      {opt.option}
                    </p>
                    <p className="text-[#1C75BC] text-sm leading-relaxed text-justify">
                      {opt.text}
                    </p>
                  </div>
                ))}
              </div>

              {/* Extra Section (for Bookmarks) */}
              {section.extra && (
                <div className="space-y-4 pt-4">
                  <h2 className="text-[#1C75BC] text-2xl font-bold border-b-2 border-[#1C75BC]/20 pb-2">
                    {section.extra.title}
                  </h2>
                  {section.extra.content.map((opt, oIdx) => (
                    <div key={oIdx} className="space-y-2">
                      <p className="text-[#1C75BC] font-bold text-sm uppercase tracking-wide">
                        {opt.option}
                      </p>
                      <p className="text-[#1C75BC] text-sm leading-relaxed text-justify">
                        {opt.text}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
        
        {/* Footer info */}
        <div className="mt-24 text-center text-[#1C75BC]/60 py-8 border-t border-[#1C75BC]/10 no-print">
          <p>© {new Date().getFullYear()} Sydney Funeral Printing. All rights reserved.</p>
        </div>
      </div>
    </main>
  );
}
